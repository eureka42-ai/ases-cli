// PHASE-32 (EVO-02, EVR-009): autocompletar dos ARGUMENTOS de todo comando `/` (chat e técnicos). Depois do comando e
// de um espaço, a TUI lista as opções da posição atual: valores fixos (`/config modo` → manual|auto|hybrid) ou do projeto
// (IAs, tarefas, fases, lições, problemas, extensões, aprovações). Só sugere; quem valida continua sendo o comando.
import { PHASE_STATES, TASK_STATES } from '@aer/contracts';
import { LOGO_MODES, THEME_CHOICES } from '@aer/branding';

export interface ArgItem { value: string; desc?: string }

/** O que o projeto tem agora (lido a cada tecla; listas pequenas). */
export interface ArgCtx {
  providers: readonly string[];
  tasks: readonly { id: string; state: string; title: string }[];
  phases: readonly { id: string; state: string; title: string }[];
  lessons: readonly { id: string; state: string }[];
  issues: readonly { id: string; state: string; title: string }[];
  extensions: readonly { id: string; name: string }[];
  approvals: readonly { id: string }[];
  clouds: readonly string[];
  /** passaportes em .ases/passports (caminho relativo ao projeto) */
  passports?: readonly string[];
  /** ids dos hooks em .ases/hooks.json */
  hooks?: readonly string[];
}

type Pos = (ctx: ArgCtx, prev: readonly string[]) => ArgItem[];
const opts = (...v: string[]): Pos => () => v.map((value) => ({ value }));
const providers: Pos = (c) => c.providers.map((value) => ({ value }));
const tasks = (filter?: (s: string) => boolean): Pos => (c) => c.tasks.filter((t) => !filter || filter(t.state)).map((t) => ({ value: t.id, desc: `${t.state} · ${t.title}` }));
const phases: Pos = (c) => c.phases.map((p) => ({ value: p.id, desc: `${p.state} · ${p.title}` }));
const byFirst = (table: Record<string, Pos>): Pos => (c, prev) => table[prev[0] ?? '']?.(c, prev) ?? [];

/** Argumentos por comando (nome interno em português), posição a posição. */
const SPECS: Record<string, Pos[]> = {
  // chat
  '/ajuda': [opts('avançado')],
  '/ia': [providers],
  '/modelo': [providers, opts('padrão')],
  '/fila': [opts('reenviar', 'limpar')],
  '/indice': [opts('apagar')],
  '/visual': [opts('http://localhost:5173/'), opts('--larguras', '--trace', '--rede')],
  '/fork': [(c) => [{ value: 'comparar' }, { value: 'escolher' }, ...tasks((s) => s === 'PLANNED' || s === 'READY')(c, [])], (c, p) => (p[0] === 'comparar' || p[0] === 'escolher' ? tasks((s) => s === 'BLOCKED')(c, p) : c.providers.map((value) => ({ value })))],
  '/hooks': [opts('aprovar', 'revogar'), (c, p) => (p[0] === 'aprovar' || p[0] === 'revogar' ? (c.hooks ?? []).map((value) => ({ value })) : [])],
  '/passaporte': [opts('exportar', 'importar'), (c, p) => (p[0] === 'importar' ? (c.passports ?? []).map((value) => ({ value })) : [])],
  '/verificar': [opts('fixar')],
  '/plano': [opts('executar', 'editar')],
  '/atualizar': [opts('verificar')],
  '/sincronizar': [opts('github', 'nuvem', 'ambos', 'status', 'desligar')],
  '/conectar': [(c) => c.clouds.map((value) => ({ value }))],
  '/ver': [tasks()],
  '/aceitar': [tasks((s) => s === 'REVIEW' || s === 'APPROVED'), opts('--arquivos', '--assumo-risco')],
  '/refazer': [tasks((s) => s === 'REVIEW')],
  '/trocar': [tasks((s) => s !== 'COMPLETED' && s !== 'CANCELLED'), providers],
  '/licao': [opts('aprovar', 'arquivar'), (c, p) => (p[0] === 'aprovar' || p[0] === 'arquivar' ? c.lessons.filter((l) => (p[0] === 'aprovar' ? l.state === 'PROPOSED' : l.state !== 'ARCHIVED')).map((l) => ({ value: l.id, desc: l.state })) : [])],
  '/problema': [opts('corrigir', 'resolver'), (c, p) => (p[0] === 'corrigir' || p[0] === 'resolver' ? c.issues.filter((x) => x.state === 'OPEN').map((x) => ({ value: x.id, desc: x.title })) : [])],
  '/config': [
    opts('consentir', 'revogar', 'limite', 'principal', 'modo', 'revisão', 'teste', 'tema', 'logo', 'idioma', 'atualizacao', 'orçamento', 'conta', 'visual', 'notificações'),
    byFirst({
      consentir: (c) => [{ value: 'todas' }, ...providers(c, [])],
      revogar: (c) => [{ value: 'todas' }, ...providers(c, [])],
      limite: providers,
      principal: providers,
      modo: opts('manual', 'auto', 'hybrid'),
      'revisão': opts('on', 'off'),
      tema: () => THEME_CHOICES.map((value) => ({ value })),
      logo: () => LOGO_MODES.map((value) => ({ value })),
      idioma: opts('pt', 'en', 'es', 'auto'),
      atualizacao: opts('auto', 'avisar', 'off'),
      'orçamento': opts('tentativas', 'tokens', 'minutos'),
      conta: providers,
      visual: opts('normal', 'compacto', 'debug', 'iniciante'),
      'notificações': opts('on', 'off'),
    }),
  ],
  // técnicos
  '/tasks': [phases],
  '/task': [(c) => [{ value: 'new' }, { value: 'move' }, ...tasks()(c, [])], byFirst({ new: phases, move: tasks() }), byFirst({ move: () => TASK_STATES.map((value) => ({ value })) })],
  '/phase': [opts('new', 'move', 'order'), byFirst({ move: phases }), byFirst({ move: () => PHASE_STATES.map((value) => ({ value })) })],
  '/dep': [opts('add'), byFirst({ add: tasks() }), byFirst({ add: tasks() })],
  '/evidence': [opts('add'), byFirst({ add: tasks() })],
  '/run': [(c) => [...phases(c, []), { value: '--parallel' }, { value: '--timeout' }, { value: '--consent' }]],
  '/cancel': [tasks((s) => s === 'RUNNING' || s === 'RESERVED' || s === 'VERIFYING')],
  '/handoff': [tasks(), providers],
  '/review': [tasks((s) => s === 'REVIEW'), providers, opts('--perfil'), opts('segurança', 'concorrência', 'arquitetura', 'performance', 'acessibilidade', 'dados')],
  '/test': [tasks()],
  '/diff': [tasks()],
  '/usage': [tasks()],
  '/reqs': [opts('GENERAL', 'DOMAIN'), opts('PENDING', 'IN_PROGRESS', 'PASS', 'FAIL', 'BLOCKED', 'N/A')],
  '/req': [opts('add', 'approve', 'set', 'edit'), byFirst({ add: opts('HIGH', 'MEDIUM', 'LOW'), set: () => [] }), byFirst({ set: opts('PENDING', 'IN_PROGRESS', 'PASS', 'FAIL', 'BLOCKED', 'N/A') })],
  '/gate': [opts('G0', 'G1')],
  '/spec': [opts('answer', 'propose', 'validate', 'open', 'na', 'change', 'decisions')],
  '/approval': [opts('grant', 'deny'), (c, p) => (p[0] === 'grant' || p[0] === 'deny' ? c.approvals.map((a) => ({ value: a.id })) : [])],
  '/ext': [(c) => [...['discover', 'approve', 'install', 'reject', 'sugerir', 'catalogo'].map((value) => ({ value })), ...c.extensions.map((e) => ({ value: e.id, desc: e.name }))], (c, p) => (['approve', 'install', 'reject'].includes(p[0] ?? '') ? c.extensions.map((e) => ({ value: e.id, desc: e.name })) : p[0] === 'sugerir' ? c.tasks.map((x) => ({ value: x.id, desc: x.title })) : p[0] === 'catalogo' ? [{ value: 'instalar' }] : [])],
};

export interface ArgCompletion {
  /** a palavra sendo digitada (o que a escolha substitui) */
  token: string;
  items: ArgItem[];
  /** depois de completar esta posição ainda há argumentos a sugerir */
  more: boolean;
}

/**
 * Sugestões para a linha `/cmd arg1 arg2 pala` (cmd já no nome interno em português). Sem espaço depois do comando,
 * não há argumento em edição: undefined (o menu de comandos cuida disso).
 */
export function argCompletion(cmd: string, typedArgs: string, ctx: ArgCtx, max = 10): ArgCompletion | undefined {
  const spec = SPECS[cmd];
  if (!spec) return undefined;
  const parts = typedArgs.split(/\s+/);
  const token = parts.pop() ?? '';
  const prev = parts.filter(Boolean);
  const pos = spec[prev.length];
  if (!pos) return undefined;
  const q = token.toLowerCase();
  const all = pos(ctx, prev);
  if (all.some((i) => i.value.toLowerCase() === q) && q) return { token, items: [], more: prev.length + 1 < spec.length };
  const starts = all.filter((i) => i.value.toLowerCase().startsWith(q));
  const has = all.filter((i) => !i.value.toLowerCase().startsWith(q) && i.value.toLowerCase().includes(q));
  const items = [...starts, ...has].slice(0, max);
  return items.length ? { token, items, more: prev.length + 1 < spec.length } : undefined;
}

/** Comandos técnicos também no menu do `/` (depois dos do chat), com a descrição da ajuda avançada. */
export const TECH_MENU: readonly { cmd: string; desc: string }[] = [
  { cmd: '/status', desc: 'estado do engine e contagem de tarefas' },
  { cmd: '/phases', desc: 'lista as fases' },
  { cmd: '/phase', desc: 'cria, move ou reordena fases' },
  { cmd: '/tasks', desc: 'lista as tarefas (de uma fase)' },
  { cmd: '/task', desc: 'detalhe, cria ou move uma tarefa' },
  { cmd: '/dep', desc: 'dependência entre tarefas' },
  { cmd: '/evidence', desc: 'registra evidência (arquivo + SHA-256)' },
  { cmd: '/schedule', desc: 'ordem do scheduler e por quê' },
  { cmd: '/run', desc: 'executa as tarefas READY' },
  { cmd: '/cancel', desc: 'cancela uma tarefa em execução' },
  { cmd: '/handoff', desc: 'troca o executor de uma tarefa parada' },
  { cmd: '/review', desc: 'revisão independente por outra IA' },
  { cmd: '/test', desc: 'roda um teste real no último checkpoint' },
  { cmd: '/resume', desc: 'recupera tentativas interrompidas' },
  { cmd: '/usage', desc: 'consumo por IA, com a fonte' },
  { cmd: '/diff', desc: 'diff da tentativa contra a base' },
  { cmd: '/reqs', desc: 'matriz de requisitos' },
  { cmd: '/req', desc: 'detalhe, cria, aprova ou muda requisito' },
  { cmd: '/spec', desc: 'entrevista ASES-500' },
  { cmd: '/gate', desc: 'verifica o gate metodológico' },
  { cmd: '/change', desc: 'registra uma CHANGE aprovada' },
  { cmd: '/approval', desc: 'pedidos e aprovações' },
  { cmd: '/ext', desc: 'Skills, MCP e plugins (registry)' },
  { cmd: '/doctor', desc: 'diagnóstico das IAs, sem custo' },
];
