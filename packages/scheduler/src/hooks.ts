// PHASE-38 (EVO-07, EVR-029/031, AER-REQ-279/281): hooks de ciclo de vida do projeto. Declarados em .ases/hooks.json
// (argv, nunca shell), só rodam depois de APROVADOS pelo hash exato (declaração + script); mudou, volta a PENDENTE.
// Before* são fail-closed: falha, timeout ou erro vetam a ação. Rodam sem as credenciais das IAs, com timeout e saída
// limitada. Não podem mudar o estado do AER: só permitem ou vetam. Nada do repositório roda por padrão.
import { createHash } from 'node:crypto';
import { execFile } from 'node:child_process';
import { existsSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';
import type { ProjectStore } from '@aer/persistence';
import { redactText, scopedEnv } from '@aer/provider-sdk';

/** Catálogo versionado: onde o runtime controla a ação, o hook é determinístico; onde não controla, não se simula. */
export const HOOK_EVENTS = {
  BeforePlan: { supported: true, blocking: true, when: 'antes de um plano aprovado começar a rodar' },
  BeforeTask: { supported: true, blocking: true, when: 'antes de cada tentativa de tarefa' },
  BeforeTest: { supported: true, blocking: true, when: 'antes do teste do projeto rodar numa worktree' },
  BeforeReview: { supported: true, blocking: true, when: 'antes de uma revisão independente' },
  BeforeMerge: { supported: true, blocking: true, when: 'antes do /aceitar integrar (depois da checagem de integração)' },
  AfterTask: { supported: true, blocking: false, when: 'quando uma tarefa do plano termina (só registro)' },
  OnProviderFailure: { supported: true, blocking: false, when: 'quando uma IA falha por cota, login ou travamento (só registro)' },
  BeforeToolUse: { supported: false, blocking: false, when: 'acontece dentro da IA; o AER só vê os pedidos de permissão do ACP e já aplica a política dele' },
  BeforeFileWrite: { supported: false, blocking: false, when: 'acontece dentro da IA; a escrita é conferida pelas fronteiras e pelo gate de integração' },
  OnContextLimit: { supported: false, blocking: false, when: 'nenhuma IA informa o limite de contexto ao AER' },
} as const;
export type HookEvent = keyof typeof HOOK_EVENTS;
export const HOOKS_SCHEMA = 'aer-hooks/1';

export interface HookDecl { id: string; event: HookEvent; argv: string[]; timeoutSec?: number }
export interface HookState { decl: HookDecl; sha256: string; state: 'ACTIVE' | 'PENDING' | 'REVOKED'; problem?: string }

const hooksFile = (root: string) => path.join(root, '.ases', 'hooks.json');
const sha = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');

/** Lê e valida .ases/hooks.json. Declaração inválida não roda (e aparece com o problema no /hooks). */
export function loadHooks(root: string): { hooks: HookDecl[]; problems: string[] } {
  const f = hooksFile(root);
  if (!existsSync(f)) return { hooks: [], problems: [] };
  let j: unknown;
  try {
    j = JSON.parse(readFileSync(f, 'utf8'));
  } catch (err) {
    return { hooks: [], problems: [`.ases/hooks.json inválido: ${(err as Error).message}`] };
  }
  const o = j as { schema?: unknown; hooks?: unknown };
  if (o?.schema !== HOOKS_SCHEMA || !Array.isArray(o.hooks)) return { hooks: [], problems: [`.ases/hooks.json precisa de "schema": "${HOOKS_SCHEMA}" e "hooks": [...]`] };
  const hooks: HookDecl[] = [];
  const problems: string[] = [];
  const ids = new Set<string>();
  for (const h of o.hooks as Record<string, unknown>[]) {
    const id = String(h?.id ?? '');
    const bad = (why: string) => problems.push(`hook ${id || '?'}: ${why}`);
    if (!/^[a-z0-9][a-z0-9-]{0,40}$/.test(id) || ids.has(id)) { bad('id inválido ou repetido (a-z, 0-9, -)'); continue; }
    if (!(String(h.event) in HOOK_EVENTS)) { bad(`evento desconhecido: ${String(h.event)}`); continue; }
    if (!HOOK_EVENTS[h.event as HookEvent].supported) { bad(`${String(h.event)} não é interceptável pelo AER (${HOOK_EVENTS[h.event as HookEvent].when})`); continue; }
    if (!Array.isArray(h.argv) || !h.argv.length || h.argv.some((a) => typeof a !== 'string' || !a)) { bad('argv precisa ser uma lista de argumentos, sem shell'); continue; }
    const t = h.timeoutSec === undefined ? 30 : Number(h.timeoutSec);
    if (!Number.isInteger(t) || t < 1 || t > 300) { bad('timeoutSec entre 1 e 300'); continue; }
    ids.add(id);
    hooks.push({ id, event: h.event as HookEvent, argv: h.argv as string[], timeoutSec: t });
  }
  return { hooks, problems };
}

/** Hash que a aprovação fixa: a declaração + o conteúdo de todo argumento que é arquivo do projeto (o script). */
export function hookHash(root: string, h: HookDecl): string {
  const files = h.argv.flatMap((a) => {
    const abs = path.resolve(root, a);
    const rel = path.relative(root, abs);
    if (rel.startsWith('..') || path.isAbsolute(rel)) return [];
    try {
      return statSync(abs).isFile() ? [`${rel}:${sha(readFileSync(abs))}`] : [];
    } catch {
      return [];
    }
  });
  return sha(JSON.stringify({ id: h.id, event: h.event, argv: h.argv, timeoutSec: h.timeoutSec ?? 30, files }));
}

/** Estado de cada hook a partir dos eventos HookApproved/HookRevoked (aprovação vale só para o hash exato). */
export function hookStates(root: string, store: ProjectStore): { states: HookState[]; problems: string[] } {
  const { hooks, problems } = loadHooks(root);
  const last = new Map<string, { type: string; sha256: string }>();
  for (const e of store.eventsSince(0, 1_000_000)) {
    if (e.eventType === 'HookApproved' || e.eventType === 'HookRevoked') last.set(String(e.payload.id), { type: e.eventType, sha256: String(e.payload.sha256 ?? '') });
  }
  return {
    problems,
    states: hooks.map((decl) => {
      const h = hookHash(root, decl);
      const l = last.get(decl.id);
      const state: HookState['state'] = l?.type === 'HookApproved' && l.sha256 === h ? 'ACTIVE' : l?.type === 'HookRevoked' ? 'REVOKED' : 'PENDING';
      return { decl, sha256: h, state, ...(l?.type === 'HookApproved' && l.sha256 !== h ? { problem: 'mudou depois de aprovado: aprove de novo' } : {}) };
    }),
  };
}

export interface HookOutcome { allowed: boolean; ran: { id: string; ok: boolean; exitCode: number | null; detail: string }[]; reason?: string }

function runOne(root: string, h: HookDecl, env: Record<string, string | undefined>): Promise<{ ok: boolean; exitCode: number | null; detail: string }> {
  return new Promise((resolve) => {
    execFile(h.argv[0]!, h.argv.slice(1), { cwd: root, env: env as NodeJS.ProcessEnv, timeout: (h.timeoutSec ?? 30) * 1000, maxBuffer: 1024 * 1024, windowsHide: true, shell: false }, (err, stdout, stderr) => {
      const tail = redactText(`${stdout}\n${stderr}`.trim().split('\n').slice(-3).join(' '), 300).text;
      if (!err) return resolve({ ok: true, exitCode: 0, detail: tail });
      const e = err as NodeJS.ErrnoException & { killed?: boolean; code?: number | string };
      resolve({ ok: false, exitCode: typeof e.code === 'number' ? e.code : null, detail: e.killed ? `tempo esgotado (${h.timeoutSec}s)` : typeof e.code === 'string' ? `não executou: ${e.code}` : tail || `exit ${String(e.code)}` });
    });
  });
}

/**
 * Roda os hooks ATIVOS do evento. Os Before (bloqueantes): o primeiro que falhar veta (fail-closed). After e On: só registram.
 * `context` vira variáveis AER_* (ids, nunca conteúdo).
 */
export async function runHooks(root: string, store: ProjectStore, event: HookEvent, context: Record<string, string> = {}, mutate?: (fn: (s: ProjectStore) => void) => void): Promise<HookOutcome> {
  const active = hookStates(root, store).states.filter((s) => s.state === 'ACTIVE' && s.decl.event === event);
  const out: HookOutcome = { allowed: true, ran: [] };
  if (!active.length) return out;
  // sem credenciais de nenhuma IA nem do AER; só o que o processo precisa para rodar
  const env = { ...scopedEnv('hook', process.env), AER_HOOK_EVENT: event, ...Object.fromEntries(Object.entries(context).map(([k, v]) => [`AER_${k.toUpperCase()}`, v])) };
  for (const s of active) {
    const r = await runOne(root, s.decl, env);
    out.ran.push({ id: s.decl.id, ...r });
    const record = (st: ProjectStore) => st.appendEvent({ eventType: 'HookRan', payload: { id: s.decl.id, event, ok: r.ok, exitCode: r.exitCode, detail: r.detail, ...context } });
    if (mutate) mutate(record);
    else record(store);
    if (!r.ok && HOOK_EVENTS[event].blocking) {
      out.allowed = false;
      out.reason = `hook ${s.decl.id} (${event}) vetou: ${r.detail}`;
      break;
    }
  }
  return out;
}
