import { createHash } from 'node:crypto';
import { createWorktree, currentBranch, git, headCommit, isClean, isCleanForMerge, mergeBranch, removeWorktree, GitError } from '@aer/git-bridge';
import { redactText, runShort, type ProcessPlatform } from '@aer/provider-sdk';
import { StoreError, type ProjectStore } from '@aer/persistence';

export type MergeOutcome =
  | { status: 'COMPLETED'; commit: string }
  | { status: 'MERGED_PENDING_EVIDENCE'; commit: string; reason: string }
  | { status: 'CONFLICT'; files: string[] };

/**
 * Fila de merge serializada (AER-REQ-056): uma trava por branch alvo no banco, válida entre processos.
 * Pré-condições são verificadas ANTES de entrar em MERGING (a máquina de estados só sai de MERGING para COMPLETED/CONFLICT).
 */
export async function mergeTask(store: ProjectStore, root: string, taskId: string, o: { ownerId: string; target: string; lockTtlMs?: number; branch?: string }): Promise<MergeOutcome> {
  const task = store.getTask(taskId);
  if (!task) throw new StoreError('NOT_FOUND', `task ${taskId} not found`);
  if (task.state !== 'APPROVED') throw new StoreError('INVALID_TRANSITION', `${taskId} must be APPROVED to merge (is ${task.state})`);
  const attempt = store.listAttempts(taskId).filter((a) => a.branch).at(-1);
  if (!attempt?.branch) throw new StoreError('NOT_FOUND', `${taskId} has no attempt branch to merge`);
  const branch = o.branch ?? attempt.branch; // PHASE-36: aceite seletivo integra a branch montada só com os arquivos escolhidos
  const lock = `merge:${o.target}`;
  if (!store.acquireLock(lock, o.ownerId, o.lockTtlMs ?? 120_000)) throw new StoreError('LOCKED', `another merge into ${o.target} is in progress`);
  try {
    if ((await currentBranch(root)) !== o.target) throw new GitError('WRONG_BRANCH', `main checkout is not on ${o.target}`);
    // .ases/ é do engine (espelho e relatórios reescritos a cada evento) e nenhuma tarefa escreve nele: não conta como sujo
    if (!(await isCleanForMerge(root))) throw new GitError('DIRTY_TREE', 'main checkout has uncommitted changes; refusing to merge (human work is preserved)');
    let v = store.transitionTask(taskId, 'MERGING', task.version, `merge ${branch} -> ${o.target}`);
    store.appendEvent({ eventType: 'TaskMergeStarted', phaseId: task.phaseId, taskId, attemptId: attempt.id, payload: { branch, target: o.target } });
    const r = await mergeBranch(root, branch, o.target, `${taskId}: ${task.title} (${attempt.id})`);
    if (r.status === 'CONFLICT') {
      store.transitionTask(taskId, 'CONFLICT', v, `conflito em ${r.files.join(', ')}`);
      return r;
    }
    store.appendEvent({ eventType: 'TaskMerged', phaseId: task.phaseId, taskId, attemptId: attempt.id, payload: { branch, target: o.target, commit: r.commit } });
    try {
      v = store.transitionTask(taskId, 'COMPLETED', v, `merge ${r.commit.slice(0, 12)}`);
      return { status: 'COMPLETED', commit: r.commit };
    } catch (err) {
      // integrado, mas sem evidência/teste aprovado: fica em MERGING até a evidência existir (nunca falso DONE)
      if (err instanceof StoreError && (err.code === 'EVIDENCE_REQUIRED' || err.code === 'TESTS_FAILING')) return { status: 'MERGED_PENDING_EVIDENCE', commit: r.commit, reason: err.message };
      throw err;
    }
  } finally {
    store.releaseLock(lock, o.ownerId);
  }
}

const AER_IDENTITY = { GIT_AUTHOR_NAME: 'ases (integração)', GIT_AUTHOR_EMAIL: 'ases@eureka42.invalid', GIT_COMMITTER_NAME: 'ases (integração)', GIT_COMMITTER_EMAIL: 'ases@eureka42.invalid' };

export interface IntegrationCheck {
  ok: boolean;
  /** commit do branch alvo sobre o qual a integração foi simulada */
  base: string;
  merged: string[];
  conflict?: { taskId: string; files: string[] };
  tests: 'PASS' | 'FAIL' | 'NONE';
  exitCode?: number;
  /** SHA-256 do diff integrado (base → resultado), registrado no evento */
  diffSha256: string;
  reason: string;
}

/**
 * PHASE-36 (EVO-05, EVR-022/023, AER-REQ-272/273): integra as tarefas NUMA WORKTREE À PARTE, a partir do commit atual do
 * alvo, e roda o teste autorizado do projeto ali. O checkout do usuário não é tocado; a worktree é do AER e é removida.
 * `branches` permite trocar a branch de uma tarefa (aceite seletivo).
 */
export async function simulateIntegration(store: ProjectStore, root: string, taskIds: string[], o: { target: string; platform: ProcessPlatform; testCommand?: string[]; testsApproved?: boolean; branches?: Record<string, string> }): Promise<IntegrationCheck> {
  const base = await git(root, ['rev-parse', `${o.target}^{commit}`]);
  const n = store.eventsSince(0, 1_000_000).filter((e) => e.eventType === 'IntegrationChecked').length + 1;
  const wt = await createWorktree(root, 'TAR-0000', `INT-${String(n).padStart(4, '0')}`, base);
  const merged: string[] = [];
  let r: Omit<IntegrationCheck, 'base' | 'merged' | 'diffSha256'> = { ok: true, tests: 'NONE', reason: '' };
  try {
    for (const id of taskIds) {
      const branch = o.branches?.[id] ?? store.listAttempts(id).filter((a) => a.branch).at(-1)?.branch;
      if (!branch) {
        r = { ok: false, tests: 'NONE', reason: `${id} não tem branch para integrar` };
        break;
      }
      try {
        await git(wt.path, ['merge', '--no-ff', '--no-edit', '-m', `integração simulada: ${id}`, branch], AER_IDENTITY);
        merged.push(id);
      } catch {
        const files = (await git(wt.path, ['diff', '--name-only', '--diff-filter=U']).catch(() => '')).split('\n').filter(Boolean);
        await git(wt.path, ['merge', '--abort']).catch(() => undefined);
        r = { ok: false, conflict: { taskId: id, files }, tests: 'NONE', reason: `${id} conflita com o que já está integrado${files.length ? ` em ${files.join(', ')}` : ''}` };
        break;
      }
    }
    if (r.ok && o.testCommand && o.testsApproved) {
      const t = await runShort(o.platform, o.testCommand[0]!, o.testCommand.slice(1), { cwd: wt.path, timeoutMs: 10 * 60_000 });
      const exitCode = t.exitCode ?? (t.timedOut ? 124 : 127);
      r = exitCode === 0 ? { ok: true, tests: 'PASS', exitCode, reason: 'integração e testes do conjunto passaram' }
        : { ok: false, tests: 'FAIL', exitCode, reason: `os testes do conjunto falharam (\`${o.testCommand.join(' ')}\` saiu com ${exitCode}): ${redactText(`${t.stdout}\n${t.stderr}`.trim().split('\n').slice(-3).join(' '), 300).text}` };
    } else if (r.ok) r = { ok: true, tests: 'NONE', reason: 'integração sem conflito; sem teste autorizado no projeto (configure com /config teste)' };
  } finally {
    const diffSha256 = createHash('sha256').update(await git(wt.path, ['diff', base, 'HEAD']).catch(() => '')).digest('hex');
    if (!(await isClean(wt.path))) {
      await git(wt.path, ['checkout', '--', '.']).catch(() => undefined);
      await git(wt.path, ['clean', '-fdq']).catch(() => undefined);
    }
    await removeWorktree(root, wt.path).catch(() => undefined);
    await git(root, ['branch', '-D', wt.branch]).catch(() => undefined);
    store.appendEvent({ eventType: 'IntegrationChecked', payload: { tasks: taskIds, target: o.target, base, ok: r.ok, tests: r.tests, conflict: r.conflict ?? null, diffSha256, reason: r.reason } });
    Object.assign(r, { base, merged, diffSha256 });
  }
  return r as IntegrationCheck;
}

/**
 * PHASE-36 (EVR-024): branch com SÓ os arquivos escolhidos da última tentativa, a partir da base dela. O resto da
 * tentativa não é aplicado. Devolve a branch (que passa pela integração simulada antes do merge).
 */
export async function selectiveBranch(store: ProjectStore, root: string, taskId: string, files: string[]): Promise<{ branch: string; rejected: string[] }> {
  const a = store.listAttempts(taskId).filter((x) => x.branch && x.baseCommit).at(-1);
  if (!a?.branch || !a.baseCommit) throw new StoreError('NOT_FOUND', `${taskId} has no attempt branch`);
  const changed = (await git(root, ['diff', '--name-only', `${a.baseCommit}...${a.branch}`])).split('\n').filter(Boolean);
  const unknown = files.filter((f) => !changed.includes(f));
  if (unknown.length) throw new StoreError('INVALID_INPUT', `fora da tarefa: ${unknown.join(', ')} (mudados nela: ${changed.join(', ') || 'nenhum'})`);
  const n = store.listAttempts(taskId).length;
  const wt = await createWorktree(root, taskId, `SEL-${String(n).padStart(4, '0')}`, a.baseCommit);
  try {
    for (const f of files) {
      const existsInBranch = await git(root, ['cat-file', '-e', `${a.branch}:${f}`]).then(() => true, () => false);
      if (existsInBranch) await git(wt.path, ['checkout', a.branch, '--', f]);
      else await git(wt.path, ['rm', '-q', '--', f]);
    }
    await git(wt.path, ['commit', '-q', '-m', `${taskId}: aceite seletivo (${files.join(', ')})`], AER_IDENTITY);
  } finally {
    await removeWorktree(root, wt.path).catch(() => undefined);
  }
  return { branch: wt.branch, rejected: changed.filter((f) => !files.includes(f)) };
}
