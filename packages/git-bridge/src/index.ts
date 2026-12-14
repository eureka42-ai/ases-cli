import { execFile } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readlinkSync, realpathSync, rmSync, unlinkSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';

const run = promisify(execFile);

export class GitError extends Error {
  readonly code: 'GIT_FAILED' | 'NOT_A_REPO' | 'DIRTY_TREE' | 'WRONG_BRANCH' | 'INVALID_ID' | 'PATH_ESCAPE' | 'NOT_CLEAN';
  readonly stderr: string;
  constructor(code: GitError['code'], message: string, stderr = '') {
    super(message);
    this.name = 'GitError';
    this.code = code;
    this.stderr = stderr;
  }
}

/** git oficial, argumentos em vetor e sem shell (§7.6, AER-REQ-109); nunca pede credencial interativa. */
export async function git(cwd: string, args: readonly string[], env: Record<string, string> = {}): Promise<string> {
  try {
    const { stdout } = await run('git', [...args], {
      cwd, env: { ...process.env, GIT_TERMINAL_PROMPT: '0', LC_ALL: 'C', ...env }, maxBuffer: 16 * 1024 * 1024, windowsHide: true,
    });
    return stdout.trimEnd();
  } catch (err) {
    const e = err as { stderr?: string; message: string; code?: unknown };
    throw new GitError('GIT_FAILED', `git ${args.join(' ')} failed: ${(e.stderr ?? e.message).trim()}`, e.stderr ?? '');
  }
}

export const headCommit = (cwd: string) => git(cwd, ['rev-parse', 'HEAD']);
export const currentBranch = (cwd: string) => git(cwd, ['symbolic-ref', '--short', 'HEAD']);
export async function repoRoot(cwd: string): Promise<string> {
  try {
    return realpathSync.native(await git(cwd, ['rev-parse', '--show-toplevel']));
  } catch {
    throw new GitError('NOT_A_REPO', `${cwd} is not inside a Git repository`);
  }
}

/** Limpo = nada modificado, nada staged e nenhum arquivo não rastreado (fora os ignorados). */
export async function isClean(cwd: string): Promise<boolean> {
  return (await git(cwd, ['status', '--porcelain=v1', '--untracked-files=all'])) === '';
}

/** Limpo para merge: como `isClean`, mas ignora `.ases/` (espelho e relatórios do engine; nenhuma tarefa escreve nele). */
export async function isCleanForMerge(cwd: string): Promise<boolean> {
  return (await git(cwd, ['status', '--porcelain=v1', '--untracked-files=all', '--', '.', ':(exclude).ases'])) === '';
}

const TASK_RE = /^TAR-\d{4,}$/;
const ATT_RE = /^(ATT|REV|TST|INT|SEL|CNS)-\d{4,}$/; // REV: revisão read-only; TST: teste (PHASE-11); INT: integração; SEL: aceite seletivo (PHASE-36)

export interface Worktree {
  path: string;
  branch: string;
  baseCommit: string;
}

// `git worktree add/remove` simultâneos no mesmo repo disputam .git/worktrees ("failed to read …/commondir", CI run
// 45460214446). O engine é o único escritor do projeto, então uma fila por repo neste processo basta.
const worktreeQueue = new Map<string, Promise<unknown>>();
function serialized<T>(root: string, fn: () => Promise<T>): Promise<T> {
  const next = (worktreeQueue.get(root) ?? Promise.resolve()).then(fn, fn);
  worktreeQueue.set(root, next.catch(() => undefined));
  return next;
}

/** Worktree isolada por tarefa/attempt em .ases/worktrees, branch ases/TAR-XXXX/ATT-XXXX (AER-REQ-051/052/053). */
export async function createWorktree(root: string, taskId: string, attemptId: string, base = 'HEAD'): Promise<Worktree> {
  if (!TASK_RE.test(taskId) || !ATT_RE.test(attemptId)) throw new GitError('INVALID_ID', `invalid ids ${taskId}/${attemptId}`);
  const baseCommit = await git(root, ['rev-parse', '--verify', `${base}^{commit}`]);
  const branch = `ases/${taskId}/${attemptId}`;
  const wt = path.join(root, '.ases', 'worktrees', `${taskId}-${attemptId}`);
  await serialized(root, () => git(root, ['worktree', 'add', '-b', branch, wt, baseCommit]));
  return { path: realpathSync.native(wt), branch, baseCommit };
}

/** Remove a worktree só se estiver limpa; nunca --force (alterações não confirmadas ficam para o humano). */
export async function removeWorktree(root: string, wt: string): Promise<void> {
  if (existsSync(wt) && !(await isClean(wt))) throw new GitError('NOT_CLEAN', `worktree has uncommitted changes, refusing to remove: ${wt}`);
  await serialized(root, () => git(root, ['worktree', 'remove', wt]));
}

/**
 * Resolve um caminho relativo dentro da worktree recusando fuga por '..', caminho absoluto ou symlink que aponte
 * para fora, inclusive em componentes intermediários (AER-REQ-060/164).
 */
export function resolveInside(worktree: string, rel: string): string {
  if (path.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) throw new GitError('PATH_ESCAPE', `absolute path not allowed: ${rel}`);
  const root = realpathSync.native(worktree);
  const target = path.resolve(root, rel);
  const inside = (p: string) => p === root || p.startsWith(root + path.sep);
  if (!inside(target)) throw new GitError('PATH_ESCAPE', `path escapes worktree: ${rel}`);
  // sobe até o componente mais profundo que existe SEM seguir links (lstat): um symlink quebrado também conta,
  // porque escrever nele criaria o arquivo no destino do link, fora da worktree
  const present = (p: string) => {
    try {
      lstatSync(p);
      return true;
    } catch {
      return false;
    }
  };
  let probe = target;
  while (!present(probe) && probe !== root) probe = path.dirname(probe);
  if (lstatSync(probe).isSymbolicLink()) {
    const dest = existsSync(probe) ? realpathSync.native(probe) : path.resolve(path.dirname(probe), readlinkSync(probe));
    if (!inside(dest)) throw new GitError('PATH_ESCAPE', `symlink points outside worktree: ${rel}`);
  }
  const real = realpathSync.native(existsSync(probe) ? probe : path.dirname(probe));
  if (!inside(real)) throw new GitError('PATH_ESCAPE', `path resolves outside worktree through a symlink: ${rel}`);
  return target;
}

export async function diffStat(root: string, base: string, branch: string): Promise<string> {
  return git(root, ['diff', '--stat', `${base}...${branch}`]);
}

export type MergeResult = { status: 'MERGED'; commit: string } | { status: 'CONFLICT'; files: string[] };

/**
 * Integra a branch no branch alvo do checkout principal (AER-REQ-055/057/059):
 * exige estar no alvo e com árvore limpa (nada do humano é tocado); conflito → `merge --abort` (seguro porque a árvore
 * estava limpa) e CONFLICT, sem auto-resolução. A serialização entre processos é feita por quem chama (lock no banco).
 */
export async function mergeBranch(root: string, branch: string, target: string, message: string): Promise<MergeResult> {
  if ((await currentBranch(root)) !== target) throw new GitError('WRONG_BRANCH', `main checkout is not on ${target}`);
  if (!(await isCleanForMerge(root))) throw new GitError('DIRTY_TREE', 'main checkout has uncommitted changes; refusing to merge (human work is preserved)');
  try {
    await git(root, ['merge', '--no-ff', '--no-edit', '-m', message, branch]);
    return { status: 'MERGED', commit: await headCommit(root) };
  } catch (err) {
    const files = (await git(root, ['diff', '--name-only', '--diff-filter=U']).catch(() => '')).split('\n').filter(Boolean);
    if (!files.length) throw err;
    await git(root, ['merge', '--abort']);
    return { status: 'CONFLICT', files };
  }
}

/**
 * Confirma tudo o que o agente deixou na worktree (inclusive arquivos novos) como checkpoint da tentativa.
 * Sem alterações devolve undefined. A identidade do commit é a do agente, nunca a do humano; hooks do repositório
 * não rodam aqui (--no-verify): o checkpoint só guarda o trabalho, a verificação é o gate de revisão/merge.
 */
export async function commitAll(wt: string, message: string, author: { name: string; email: string }): Promise<string | undefined> {
  if (await isClean(wt)) return undefined;
  await git(wt, ['add', '-A']);
  await git(wt, ['-c', `user.name=${author.name}`, '-c', `user.email=${author.email}`, '-c', 'commit.gpgsign=false', 'commit', '-q', '--no-verify', '-m', message]);
  return headCommit(wt);
}

/** Commit na ponta de uma branch local, ou undefined se ela não existe (tentativa sem branch, ou branch removida). */
export async function branchTip(root: string, branch: string): Promise<string | undefined> {
  try {
    return await git(root, ['rev-parse', '--verify', '--quiet', `refs/heads/${branch}^{commit}`]);
  } catch {
    return undefined;
  }
}

// ---- PHASE-18: ponto de restauração da principal (a IA edita direto no projeto; /desfazer volta) ----
const SNAPSHOT_AUTHOR = { GIT_AUTHOR_NAME: 'AER restore point', GIT_AUTHOR_EMAIL: 'restore@aer.invalid', GIT_COMMITTER_NAME: 'AER restore point', GIT_COMMITTER_EMAIL: 'restore@aer.invalid' };

/** Index temporário fora do projeto: o index real, o HEAD e o branch do usuário nunca são tocados. */
async function withTempIndex<T>(fn: (env: Record<string, string>) => Promise<T>): Promise<T> {
  const d = mkdtempSync(path.join(os.tmpdir(), 'aer-idx-'));
  try {
    return await fn({ GIT_INDEX_FILE: path.join(d, 'index') });
  } finally {
    rmSync(d, { recursive: true, force: true });
  }
}

/** Commit com o estado atual da árvore de trabalho (rastreados + não rastreados não ignorados), gravado em `ref`. */
async function snapshotTo(root: string, ref: string): Promise<string> {
  return withTempIndex(async (env) => {
    const hasHead = await git(root, ['rev-parse', '--verify', '-q', 'HEAD']).then(() => true, () => false);
    await git(root, hasHead ? ['read-tree', 'HEAD'] : ['read-tree', '--empty'], env);
    // .ases/ é do engine (espelho, relatórios): nunca entra no ponto de restauração nem é desfeito
    await git(root, ['add', '-A', '--', '.', ':(exclude).ases'], env);
    const tree = await git(root, ['write-tree'], env);
    const commit = await git(root, ['commit-tree', tree, ...(hasHead ? ['-p', 'HEAD'] : []), '-m', `AER restore point ${ref}`], { ...env, ...SNAPSHOT_AUTHOR });
    await git(root, ['update-ref', ref, commit]);
    return commit;
  });
}

const changedBetween = async (root: string, a: string, b: string) => (await git(root, ['diff', '--name-only', '--no-renames', a, b, '--', '.', ':(exclude).ases'])).split('\n').filter(Boolean);

/** Antes de um turno da principal: guarda o estado atual em `ref`. `files` = o que já difere do HEAD. */
export async function createRestorePoint(root: string, ref: string): Promise<{ commit: string; files: string[] }> {
  return serialized(root, async () => {
    const commit = await snapshotTo(root, ref);
    const hasHead = await git(root, ['rev-parse', '--verify', '-q', 'HEAD']).then(() => true, () => false);
    return { commit, files: hasHead ? await changedBetween(root, 'HEAD', commit) : (await git(root, ['ls-tree', '-r', '--name-only', commit])).split('\n').filter(Boolean) };
  });
}

/** Depois do turno: guarda o resultado em `ref-after` e devolve os arquivos que o turno mudou. */
export async function markTurnEnd(root: string, ref: string): Promise<{ touched: string[] }> {
  return serialized(root, async () => {
    await snapshotTo(root, `${ref}-after`);
    return { touched: await changedBetween(root, ref, `${ref}-after`) };
  });
}

/**
 * /desfazer: volta os arquivos que o turno mudou ao estado de `ref`. Se o usuário mexeu em algum deles depois do turno,
 * recusa e lista os arquivos (o trabalho humano nunca é sobrescrito).
 */
export async function restoreFromPoint(root: string, ref: string, touchedByTurn: string[]): Promise<{ restored: string[] } | { refused: string[] }> {
  return serialized(root, async () => {
    const now = `${ref}-now`;
    await snapshotTo(root, now);
    try {
      const changedSince = new Set(await changedBetween(root, `${ref}-after`, now));
      const refused = touchedByTurn.filter((f) => changedSince.has(f));
      if (refused.length) return { refused };
      const inPoint = new Set((await git(root, ['ls-tree', '-r', '--name-only', ref])).split('\n').filter(Boolean));
      await withTempIndex(async (env) => {
        await git(root, ['read-tree', ref], env);
        for (const f of touchedByTurn) {
          if (inPoint.has(f)) await git(root, ['checkout-index', '-f', '--', f], env);
          else if (existsSync(path.join(root, f))) unlinkSync(path.join(root, f)); // criado pelo turno
        }
      });
      return { restored: [...touchedByTurn] };
    } finally {
      await git(root, ['update-ref', '-d', now]).catch(() => undefined);
    }
  });
}

/** O que um turno da principal mudou (`ref` → `ref-after`): por arquivo, linhas +/− e o patch (sem o cabeçalho do git). */
export async function turnDiff(root: string, ref: string): Promise<{ file: string; added: number; removed: number; patch: string }[]> {
  const after = `${ref}-after`;
  const spec = ['--', '.', ':(exclude).ases'];
  const stat = (await git(root, ['diff', '--numstat', '--no-renames', ref, after, ...spec])).split('\n').filter(Boolean);
  const out: { file: string; added: number; removed: number; patch: string }[] = [];
  for (const row of stat) {
    const [a, r, ...f] = row.split('\t');
    const file = f.join('\t');
    const raw = await git(root, ['diff', '--no-color', '--no-ext-diff', '-U1', ref, after, '--', file]);
    // só as linhas do conteúdo: tira diff --git, index, ---/+++ e os @@
    const patch = raw.split('\n').filter((l) => !/^(diff --git|index |--- |\+\+\+ |@@|new file mode|deleted file mode|\\ No newline)/.test(l)).join('\n');
    out.push({ file, added: a === '-' ? 0 : Number(a), removed: r === '-' ? 0 : Number(r), patch });
  }
  return out;
}
