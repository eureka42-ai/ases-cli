// PHASE-40 (EVO-09, EVR-039/040, AER-REQ-289/290): fork de uma tarefa em alternativas (até 3), cada uma com outra IA,
// mesma descrição e requisitos, a partir da mesma base. A original fica BLOCKED até a escolha; escolher integra só a
// alternativa aceita (pelo gate de integração) e registra as rejeitadas, cujas branches ficam para auditoria.
import { git } from '@aer/git-bridge';
import { StoreError, type ProjectStore } from '@aer/persistence';

export const MAX_FORKS = 3;

export function createFork(store: ProjectStore, taskId: string, providers: string[]): string[] {
  const t = store.getTask(taskId);
  if (!t) throw new StoreError('NOT_FOUND', `task ${taskId} not found`);
  if (!['PLANNED', 'READY'].includes(t.state)) throw new StoreError('INVALID_TRANSITION', `${taskId} está ${t.state}; o fork é feito antes de a tarefa começar (PLANNED ou READY)`);
  const ps = [...new Set(providers.filter(Boolean))];
  if (ps.length < 2 || ps.length > MAX_FORKS) throw new StoreError('INVALID_INPUT', `de 2 a ${MAX_FORKS} IAs diferentes`);
  const alts = ps.map((p, i) => store.createTask({ phaseId: t.phaseId, title: `Alternativa ${i + 1} (${p}) de ${t.id}: ${t.title}`, description: t.description, reqs: t.reqs, provider: p }));
  store.transitionTask(taskId, 'BLOCKED', store.getTask(taskId)!.version, `FORKED: alternativas ${alts.join(', ')}; escolha com /fork escolher ${taskId} <alternativa>`);
  store.appendEvent({ eventType: 'ForkCreated', phaseId: t.phaseId, taskId, payload: { alternatives: alts, providers: ps } });
  return alts;
}

/** Alternativas de um fork, a partir do evento (a ligação não depende do título). */
export function forkAlternatives(store: ProjectStore, taskId: string): string[] {
  const e = store.eventsSince(0, 1_000_000).filter((x) => x.eventType === 'ForkCreated' && x.taskId === taskId).at(-1);
  return e ? (e.payload.alternatives as string[]) : [];
}

export interface ForkRow { taskId: string; provider: string; state: string; tests: string; diff: string; review: string }

/** Comparação justa: mesmos requisitos e mesma base; mostra estado, último teste, tamanho do diff e revisão. */
export async function compareFork(store: ProjectStore, root: string, taskId: string): Promise<ForkRow[]> {
  const alts = forkAlternatives(store, taskId);
  if (!alts.length) throw new StoreError('NOT_FOUND', `${taskId} não tem fork`);
  const events = store.eventsSince(0, 1_000_000);
  return Promise.all(alts.map(async (id) => {
    const t = store.getTask(id)!;
    const test = store.listTestRuns(id).at(-1);
    const a = store.listAttempts(id).filter((x) => x.branch && x.baseCommit).at(-1);
    const diff = a ? (await git(root, ['diff', '--shortstat', `${a.baseCommit!}...${a.branch!}`]).catch(() => '')).trim() || 'sem alterações' : 'ainda não rodou';
    const rv = events.filter((e) => e.taskId === id && e.eventType === 'TaskReviewRequested').at(-1)?.payload;
    return { taskId: id, provider: (t.provider ?? '?').split(':')[0]!, state: t.state, tests: test ? `exit ${test.exitCode}` : 'sem teste', diff, review: rv ? `${String(rv.verdict)}${Number(rv.critical) ? ` (${Number(rv.critical)} crítico)` : ''}` : 'sem revisão' };
  }));
}

/** Depois que a escolhida foi integrada: cancela a original e as rejeitadas (branches preservadas) e registra a escolha. */
export function closeFork(store: ProjectStore, taskId: string, chosen: string, reason: string): string[] {
  const alts = forkAlternatives(store, taskId);
  if (!alts.includes(chosen)) throw new StoreError('INVALID_INPUT', `${chosen} não é alternativa de ${taskId} (${alts.join(', ')})`);
  const rejected = alts.filter((x) => x !== chosen);
  for (const id of [...rejected, taskId]) {
    const t = store.getTask(id)!;
    if (t.state === 'COMPLETED' || t.state === 'CANCELLED') continue;
    const v = store.transitionTask(id, 'CANCEL_REQUESTED', t.version, `fork ${taskId}: escolhida ${chosen}`);
    store.transitionTask(id, 'CANCELLED', v, `fork ${taskId}: escolhida ${chosen}`);
  }
  store.appendEvent({ eventType: 'ForkChosen', taskId, payload: { chosen, rejected, reason } });
  return rejected;
}
