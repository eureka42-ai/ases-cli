import type { EventEnvelope } from '@aer/contracts';
import { StoreError, type PlannedTask, type TaskKind } from '@aer/persistence';

// PHASE-18: o plano que a principal devolve no fim da resposta, num bloco ```aer-plan (JSON).
export interface RawPlanTask { title: string; instructions: string; kind: TaskKind; dependsOn: number[]; prefer?: string }
export interface RawPlan { tasks: RawPlanTask[] }

const KINDS: readonly string[] = ['code', 'test', 'docs', 'review', 'other'];
const BLOCK_RE = /```aer-plan[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;

function validate(j: unknown): RawPlan | string {
  const tasks = (j as { tasks?: unknown } | null)?.tasks;
  if (!Array.isArray(tasks) || tasks.length < 1 || tasks.length > 12) return 'o plano precisa de 1 a 12 tarefas';
  const out: RawPlanTask[] = [];
  for (const [i, raw] of tasks.entries()) {
    const n = i + 1;
    const x = raw as Record<string, unknown>;
    if (typeof x?.title !== 'string' || !x.title.trim() || x.title.length > 120) return `tarefa ${n}: title precisa ter 1 a 120 caracteres`;
    if (typeof x.instructions !== 'string' || !x.instructions.trim() || x.instructions.length > 8000) return `tarefa ${n}: instructions precisa ter 1 a 8000 caracteres`;
    if (x.kind !== undefined && !KINDS.includes(x.kind as string)) return `tarefa ${n}: kind inválido (${String(x.kind)}); use ${KINDS.join('|')}`;
    const deps = x.dependsOn ?? [];
    if (!Array.isArray(deps) || deps.some((d) => !Number.isInteger(d))) return `tarefa ${n}: dependsOn precisa ser uma lista de números`;
    for (const d of deps as number[]) if (d < 1 || d > tasks.length) return `tarefa ${n}: dependsOn ${d} fora do intervalo 1..${tasks.length}`;
    if (x.prefer !== undefined && (typeof x.prefer !== 'string' || !/^[a-z][a-z0-9-]*$/.test(x.prefer))) return `tarefa ${n}: prefer inválido`;
    out.push({ title: x.title.trim(), instructions: x.instructions, kind: (x.kind as TaskKind | undefined) ?? 'other', dependsOn: deps as number[], ...(x.prefer ? { prefer: x.prefer as string } : {}) });
  }
  // ciclo (inclui auto-dependência): DFS com marcação
  const state = new Array<number>(out.length).fill(0);
  const visit = (i: number): boolean => {
    if (state[i] === 1) return true;
    if (state[i] === 2) return false;
    state[i] = 1;
    for (const d of out[i]!.dependsOn) if (visit(d - 1)) return true;
    state[i] = 2;
    return false;
  };
  for (let i = 0; i < out.length; i++) if (visit(i)) return `dependsOn forma um ciclo (tarefa ${i + 1})`;
  return { tasks: out };
}

/** Separa a resposta da principal do último bloco `aer-plan`. Plano inválido = `error`, e nada é executado. */
const LESSON_RE = /```aer-licao[ \t]*\r?\n([\s\S]*?)\r?\n?```/g;
/** PHASE-26 (lições): blocos ```aer-licao da principal viram sugestões; o texto sai da resposta visível. */
export function extractLessons(text: string): { text: string; lessons: string[] } {
  const lessons = [...text.matchAll(LESSON_RE)].map((m) => m[1]!.trim().replace(/\s+/g, ' ')).filter(Boolean).map((l) => l.slice(0, 500));
  return { text: lessons.length ? text.replace(LESSON_RE, '').replace(/\n{3,}/g, '\n\n').trim() : text, lessons };
}

export function parseMainReply(text: string): { reply: string; plan?: RawPlan; error?: string } {
  const blocks = [...text.matchAll(BLOCK_RE)];
  if (!blocks.length) return { reply: text };
  const reply = text.replace(BLOCK_RE, '').replace(/\n{3,}/g, '\n\n').trim();
  let j: unknown;
  try {
    j = JSON.parse(blocks.at(-1)![1]!);
  } catch (err) {
    return { reply, error: `plano com JSON inválido: ${(err as Error).message}` };
  }
  const v = validate(j);
  return typeof v === 'string' ? { reply, error: v } : { reply, plan: v };
}

/** Mínimo de tentativas de uma IA num tipo de tarefa para o histórico pesar na escolha (antes disso: neutra). */
export const MIN_SAMPLE = 3;

/** Nota de uma IA num tipo de tarefa: acertos suavizados (Laplace) menos refações; undefined = amostra pequena. */
export function historyScore(h: ProviderHistory | undefined, provider: string, kind: string): number | undefined {
  const c = h?.[provider]?.[kind];
  if (!c || c.attempts < MIN_SAMPLE) return undefined;
  return (c.ok + 1) / (c.attempts + 2) - 0.15 * (c.reworks / c.attempts);
}

/**
 * Escolhe a IA de cada tarefa, de forma determinística e explicada. A principal fica de fora sempre que houver outra
 * IA pronta (limite de 1 sessão por IA); só sem outra opção ela executa as tarefas.
 * PHASE-35 (EVR-017): entre as menos ocupadas, vence o melhor histórico NO TIPO da tarefa; com amostra pequena a nota é
 * neutra (0,5) e o desempate é alfabético — nunca uma ordem fixa por marca.
 */
export function assignProviders(plan: RawPlan, c: { ready: string[]; main: string; busy: Record<string, number>; limits: Record<string, number>; consented: Set<string>; history?: ProviderHistory }): { tasks: PlannedTask[]; reasons: string[] } {
  if (!c.ready.length) throw new StoreError('NO_PROVIDER', 'nenhuma IA pronta; rode /ias');
  const others = c.ready.filter((p) => p !== c.main);
  const candidates = others.length ? others : [c.main];
  const onlyMain = !others.length;
  const busy = { ...c.busy };
  const load = (p: string) => (busy[p] ?? 0) / (c.limits[p] ?? 1);
  const tasks: PlannedTask[] = [];
  const reasons: string[] = [];
  for (const x of plan.tasks) {
    let pick: string;
    let why: string;
    if (onlyMain) {
      pick = c.main;
      why = `${pick}: única IA disponível (principal)`;
    } else if (x.prefer && candidates.includes(x.prefer) && (busy[x.prefer] ?? 0) < (c.limits[x.prefer] ?? 1)) {
      pick = x.prefer;
      why = `${pick}: preferida pela principal`;
    } else {
      const score = (p: string) => historyScore(c.history, p, x.kind) ?? 0.5;
      pick = [...candidates].sort((a, b) => load(a) - load(b) || score(b) - score(a) || a.localeCompare(b))[0]!;
      const minOther = Math.min(...candidates.filter((p) => p !== pick).map(load));
      const h = c.history?.[pick]?.[x.kind];
      why = candidates.length > 1 && load(pick) < minOther ? `${pick}: a menos ocupada`
        : historyScore(c.history, pick, x.kind) !== undefined ? `${pick}: melhor histórico em ${x.kind} (${h!.ok} de ${h!.attempts} tentativas ok, ${h!.reworks} refação(ões))`
        : `${pick}: sem histórico suficiente em ${x.kind} (${h?.attempts ?? 0} tentativa(s)); escolha neutra`;
    }
    busy[pick] = (busy[pick] ?? 0) + 1;
    tasks.push({ title: x.title, instructions: x.instructions, provider: pick, kind: x.kind, dependsOn: x.dependsOn });
    reasons.push(why);
  }
  return { tasks, reasons };
}

/** PHASE-35 (EVR-017): desempenho de cada IA por tipo de tarefa (code/test/docs/review/other), só do histórico. */
export type ProviderHistory = Record<string, Record<string, { attempts: number; ok: number; reworks: number }>>;
export function providerHistory(events: EventEnvelope[]): ProviderHistory {
  const kindOf = new Map<string, string>();
  const attemptOf = new Map<string, { provider: string; kind: string }>();
  const lastOfTask = new Map<string, { provider: string; kind: string }>();
  const h: ProviderHistory = {};
  const cell = (p: string, k: string) => ((h[p] ??= {})[k] ??= { attempts: 0, ok: 0, reworks: 0 });
  for (const e of events) {
    const p = e.payload as Record<string, unknown>;
    if (e.eventType === 'TaskKindAssigned' && e.taskId) kindOf.set(e.taskId, String(p.kind));
    else if (e.eventType === 'AttemptStarted' && e.attemptId && e.taskId) {
      const a = { provider: String(p.providerId).split(':')[0]!, kind: kindOf.get(e.taskId) ?? 'other' };
      attemptOf.set(e.attemptId, a);
      lastOfTask.set(e.taskId, a);
      cell(a.provider, a.kind).attempts++;
    } else if (e.eventType === 'AttemptExited' && e.attemptId && attemptOf.has(e.attemptId) && p.state === 'EXITED' && p.exitCode === 0) {
      const a = attemptOf.get(e.attemptId)!;
      cell(a.provider, a.kind).ok++;
    } else if (e.eventType === 'TaskReworkRequested' && e.taskId && lastOfTask.has(e.taskId)) {
      const a = lastOfTask.get(e.taskId)!;
      cell(a.provider, a.kind).reworks++;
    }
  }
  return h;
}
