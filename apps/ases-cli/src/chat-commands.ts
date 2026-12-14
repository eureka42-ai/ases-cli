import os from 'node:os';
import { metricsText } from './metrics.ts';
import { VERSIONS } from '@aer/contracts';
import { repoRoot } from '@aer/git-bridge';
import { aboutText, LOGO_MODES, THEME_CHOICES } from '@aer/branding';
import type { PlanRow, PlannedTask } from '@aer/persistence';
import { VIEW_MODES, chatConfig, notifyEnabled, setNotify, setViewMode, viewMode, saveChatConfig, saveUiConfig, setLanguagePreference, setUpdatePrefs, updatePrefs, type ChatMode } from '@aer/project-store';
import type { ChatTurnResult, PlanResult } from '@aer/scheduler';
import { ChatSession, decidePlanMode } from './chat-session.ts';
import { changesText } from './chat-format.ts';
import type { Engine } from './engine.ts';
import { LANGS, cmdName, lang, machineLang, parseLang, setLang, t, translatedAliases } from './i18n.ts';
import { expandRefs, type RefSource } from './refs.ts';
import { TECH_MENU, argCompletion, type ArgCompletion } from './arg-complete.ts';
import { CLOUD_PROVIDERS } from './sync.ts';
import { existsSync as fsExists, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const hookIds = (root: string): string[] => {
  try {
    const j = JSON.parse(readFileSync(path.join(root, '.ases', 'hooks.json'), 'utf8')) as { hooks?: { id?: unknown }[] };
    return (j.hooks ?? []).map((h) => String(h.id ?? '')).filter(Boolean);
  } catch {
    return [];
  }
};

const listPassports = (root: string): string[] => {
  const dir = path.join(root, '.ases', 'passports');
  return fsExists(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')).sort().reverse().map((f) => `.ases/passports/${f}`) : [];
};

// PHASE-18: comandos simples em português (aprovados pelo responsável), com alias em inglês e número curto de tarefa.

export const CHAT_ALIASES: Record<string, string> = {
  '/help': '/ajuda', '/agent': '/ia', '/agents': '/ias', '/plan': '/plano', '/diff': '/ver',
  '/accept': '/aceitar', '/redo': '/refazer', '/assign': '/trocar', '/undo': '/desfazer', '/stop': '/parar', '/new': '/nova',
  '/settings': '/config', '/about': '/sobre', '/exit': '/sair', '/update': '/atualizar', '/models': '/modelo',
  '/lessons': '/licoes', '/lecciones': '/licoes', '/lesson': '/licao', '/leccion': '/licao', '/metrics': '/metricas', '/verify': '/verificar', '/issues': '/problemas', '/issue': '/problema',
  // 1.4.0: /model é o seletor de modelos (como /modelo); a IA principal é /agent (/ia)
  '/model': '/modelo', '/sync': '/sincronizar', '/connect': '/conectar',
  // nomes do menu em inglês e espanhol (i18n.ts), aceitos em qualquer idioma
  ...translatedAliases(),
};

/** Comandos do menu do `/` (nome interno em português; o menu mostra o nome no idioma atual). */
const MENU_CMDS = ['/ajuda', '/iniciar-projeto', '/ia', '/ias', '/plano', '/auto', '/tarefas', '/ver', '/aceitar', '/refazer', '/trocar', '/desfazer', '/parar', '/nova', '/modelo', '/config', '/sincronizar', '/conectar', '/atualizar', '/licoes', '/problemas', '/metricas', '/verificar', '/conformidade', '/hooks', '/busca', '/conselho', '/fork', '/visual', '/passaporte', '/fila', '/sobre', '/sair'];

export interface MenuItem { cmd: string; name: string; desc: string }
export const slashMenu = (): MenuItem[] => MENU_CMDS.map((cmd) => ({ cmd, name: cmdName(cmd), desc: t(`menu.${cmd}`) }));
/** Compatibilidade: o menu no idioma atual. */
export const SLASH_MENU = slashMenu();

/** Filtra o menu do `/` pelo que foi digitado, no nome mostrado ou no nome em português (`/mod` → /model). */
export const filterMenu = (prefix: string): MenuItem[] => {
  const p = prefix.toLowerCase();
  // PHASE-32: os comandos técnicos também aparecem, depois dos do chat
  const tech = TECH_MENU.map((m) => ({ cmd: m.cmd, name: m.cmd, desc: m.desc }));
  return [...slashMenu(), ...tech].filter((m) => m.name.startsWith(p) || m.cmd.startsWith(p));
};

/** PHASE-32 (EVR-009): sugestões do argumento em edição de `/cmd …` (apelidos em inglês/espanhol incluídos). */
export function argCompletionFor(engine: Engine, input: string): ArgCompletion | undefined {
  const m = /^(\/\S+)\s([\s\S]*)$/.exec(input);
  if (!m) return undefined;
  const raw = m[1]!.toLowerCase();
  const s = engine.store;
  return argCompletion(CHAT_ALIASES[raw] ?? raw, m[2]!, {
    providers: Object.keys(engine.providers).filter((p) => !/^simulator-\d+$/.test(p)),
    tasks: s.listTasks(), phases: s.listPhases(), lessons: s.listLessons(), issues: s.listIssues(),
    extensions: s.listExtensions(), approvals: s.listApprovals(), clouds: CLOUD_PROVIDERS.map((c) => c.id),
    passports: listPassports(engine.projectRoot),
    hooks: hookIds(engine.projectRoot),
  });
}

export const chatHelp = (): string => [
  t('help.intro', { undo: cmdName('/desfazer') }),
  '',
  ...slashMenu().map((m) => `  ${m.name.padEnd(16)} ${m.desc}`),
  '',
  t('help.other'),
  t('help.advanced'),
].join('\n');

export const CHAT_COMMANDS = new Set(['/modelo', '/ajuda', '/ia', '/ias', '/plano', '/auto', '/tarefas', '/ver', '/aceitar', '/refazer', '/trocar', '/desfazer', '/parar', '/nova', '/config', '/sobre', '/sair', '/atualizar', '/sincronizar', '/conectar', '/licao', '/licoes', '/verificar', '/metricas', '/problema', '/problemas', '/fila', '/passaporte', '/conformidade', '/hooks', '/indice', '/busca', '/simbolo', '/impacto', '/grafo', '/conselho', '/fork', '/visual']);

/** `12` → `TAR-0012`; `TAR-0012` fica igual. */
export function resolveTaskRef(ref: string): string {
  if (/^TAR-\d{4,}$/.test(ref)) return ref;
  if (/^\d{1,6}$/.test(ref)) return `TAR-${ref.padStart(4, '0')}`;
  throw Object.assign(new Error(`tarefa inválida: ${ref} (use 12 ou TAR-0012)`), { code: 'INVALID_INPUT' });
}

const sessions = new WeakMap<Engine, ChatSession>();
export function chatSession(engine: Engine): ChatSession {
  let s = sessions.get(engine);
  if (!s) sessions.set(engine, (s = new ChatSession(engine)));
  return s;
}

export function formatPlan(p: PlanRow): string {
  return [`Plano ${p.id} (${p.tasks.length} tarefa${p.tasks.length > 1 ? 's' : ''}):`,
    ...p.tasks.map((t, i) => `  ${i + 1}. ${t.title} → ${t.provider}${t.dependsOn.length ? ` · depois de ${t.dependsOn.join(', ')}` : ''}${p.reasons[i] ? ` (${p.reasons[i]})` : ''}`),
    'Enter ou /plano executar para rodar · Ctrl+E ou /plano editar 1 provider=<ia> · Ctrl+N ou /cancel descarta'].join('\n');
}

const formatResult = (r: PlanResult) => r.tasks.map((t) => `  ${t.taskId} ${t.provider} ${t.state} · testes ${t.tests} · revisão ${t.review ?? '—'}${t.swaps ? ` · trocas ${t.swaps}` : ''}${t.reworks ? ` · refações ${t.reworks}` : ''} — ${t.reason}`).join('\n');

async function replyText(engine: Engine, r: ChatTurnResult): Promise<string> {
  const chat = chatSession(engine);
  if (!r.ok) return `erro ${r.code}: ${r.message}`;
  const c = await chat.conversation();
  const lines = [`${c.main}> ${r.reply}`];
  if (r.restore) {
    // o que mudou, arquivo por arquivo, com as linhas (+ verde / − vermelho na TUI)
    if (r.restore.changes?.length) lines.push(changesText(r.restore.changes));
    else lines.push(`● Editou ${r.restore.files.join(', ')}`);
    lines.push('    /desfazer volta estas mudanças');
  }
  if (r.planError) lines.push(`plano recusado: ${r.planError}. Nada foi executado.`);
  if (r.planId) {
    const plan = engine.store.getPlan(r.planId)!;
    if (decidePlanMode(c.mode, plan, chat.consent) === 'run') {
      engine.mutate((s) => s.decidePlan(plan.id, 'auto', `modo ${c.mode}`));
      lines.push(formatPlan(plan).split('\n').slice(0, -1).join('\n'), 'executando (modo automático)…', await runPlanText(engine, plan.id));
    } else lines.push(formatPlan(plan));
  }
  return lines.join('\n');
}

async function runPlanText(engine: Engine, planId: string): Promise<string> {
  const { result, summary } = await chatSession(engine).runPlan(planId);
  return [`Resultado de ${planId}:`, formatResult(result), await replyText(engine, summary), 'Use /ver <n> para conferir e /aceitar para trazer ao projeto.'].join('\n');
}

/** Texto livre: um turno da principal. */
export async function chatMessage(engine: Engine, text: string): Promise<string> {
  // PHASE-32 (EVR-009): `@arquivo`, `@TAR-…`, `@REQ-…`, `@<ia>` viram contexto anexado; a prévia mostra o que foi
  const { text: expanded, notes, images } = expandRefs(refSource(engine), text);
  const chat = chatSession(engine);
  // PHASE-32 (EVR-012): imagem só vai para IA que recebe imagem pelo AER (ACP com suporte anunciado, codex)
  const main = (await chat.conversation()).main.split(':')[0]!;
  const IMAGE_CAPABLE = ['codex', 'kimi', 'opencode', 'google', 'grok', 'muse'];
  if (images.length && !IMAGE_CAPABLE.includes(main)) notes.push(`imagem não enviada: ${main} não recebe imagens pelo AER (troque a principal com /ia)`);
  // PHASE-34 (EVO-03): o passaporte importado vai junto da primeira mensagem depois da importação, uma vez só
  const ctx = chat.importedContext;
  chat.importedContext = undefined;
  const reply = await replyText(engine, await chat.send(ctx ? `${expanded}\n\n${ctx}` : expanded, IMAGE_CAPABLE.includes(main) ? images : undefined));
  return notes.length ? `${notes.map((n) => `  @ ${n.replace(/^@/, '')}`).join('\n')}\n${reply}` : reply;
}

export const refSource = (engine: Engine): RefSource => ({
  root: engine.projectRoot,
  task: (id) => engine.store.getTask(id),
  requirement: (id) => engine.store.getRequirement(id),
  providers: Object.keys(engine.providers).filter((p) => !/^simulator-\d+$/.test(p)),
});

export async function handleChat(engine: Engine, cmd: string, args: string[], advancedHelp: () => string): Promise<string> {
  const chat = chatSession(engine);
  const [a = '', b = '', ...rest] = args;
  switch (cmd) {
    case '/ajuda':
      return a === 'avançado' || a === 'avancado' || a === 'advanced' || a === 'avanzado' ? advancedHelp() : chatHelp();
    case '/sobre':
      return aboutText(VERSIONS.app);
    case '/visual': {
      // PHASE-44 (EVR-043): capturas e trace num navegador isolado; só endereço local, salvo --rede
      const all = [a, b, ...rest].filter(Boolean) as string[];
      const url = all.find((x) => !x.startsWith('--') && /^https?:\/\//.test(x));
      if (!url) return 'uso: /visual http://localhost:PORTA/caminho [--larguras 1280,390] [--trace] [--rede]';
      const li = all.indexOf('--larguras');
      const widths = li >= 0 ? (all[li + 1] ?? '').split(',').map(Number) : undefined;
      const { captureVisual } = await import('./visual.ts');
      const n = engine.store.eventsSince(0, 1_000_000).filter((e) => e.eventType === 'VisualCaptured').length + 1;
      const r = await captureVisual(engine.projectRoot, { id: `VIS-${String(n).padStart(4, '0')}`, url, ...(widths ? { widths } : {}), trace: all.includes('--trace'), allowNetwork: all.includes('--rede') });
      engine.mutate((s) => s.appendEvent({ eventType: 'VisualCaptured', payload: { id: r.id, url: url.split('?')[0], files: r.files, blocked: r.blocked, network: all.includes('--rede') ? 'AUTHORIZED' : 'LOCAL_ONLY', problems: r.consoleErrors.length } }));
      return [`${r.id}: ${r.files.map((f) => `${f.path} (${Math.round(f.bytes / 1024)} KB)`).join(', ')} em ${r.dir}/`,
        r.blocked.length ? `bloqueado (rede não autorizada): ${r.blocked.join(', ')}` : 'nenhum acesso fora da origem',
        r.consoleErrors.length ? `problemas: ${r.consoleErrors.join(' | ')}` : 'sem erros no console nem rolagem horizontal',
        ...(all.includes('--trace') ? [`trace: npx playwright-core show-trace ${r.dir}/trace.zip`] : [])].join('\n');
    }
    case '/conselho': {
      // PHASE-40 (EVR-037/038): pareceres independentes por perfil, depois moderação; a decisão é humana
      const { COUNCIL_PROFILES, runCouncil } = await import('@aer/scheduler');
      const all = [a, b, ...rest].filter(Boolean);
      const pi = all.indexOf('--perfis');
      const profiles = (pi >= 0 ? (all[pi + 1] ?? '').split(',') : ['arquiteto', 'segurança', 'qualidade']).map((p) => p.trim().replace(/^seguranca$/, 'segurança')).filter(Boolean);
      const bad = profiles.filter((p) => !(p in COUNCIL_PROFILES));
      if (bad.length) return `perfil desconhecido: ${bad.join(', ')} (use ${Object.keys(COUNCIL_PROFILES).join(', ')})`;
      const question = all.filter((x, i) => x !== '--consent' && x !== '--perfis' && i !== pi + 1).join(' ').trim();
      if (!question) return `uso: /conselho <pergunta> [--perfis ${Object.keys(COUNCIL_PROFILES).join(',')}] [--consent]`;
      const ready = await chat.workers();
      const consent = all.includes('--consent') ? ready : [...chat.consent];
      const c = await chat.conversation();
      const r = await runCouncil(engine.workerDeps(consent), { question, profiles: profiles as (keyof typeof COUNCIL_PROFILES)[], ready, moderator: c.main, signal: new AbortController().signal });
      return [`${r.id}: ${r.opinions.filter((o) => o.ok).length}/${r.opinions.length} parecer(es) independente(s) · relatório ${r.reportPath}`,
        ...r.opinions.map((o) => `  ${o.profile.padEnd(14)} ${o.provider}${o.ok ? '' : ` — sem parecer: ${o.reason}`}`),
        '', r.synthesis.slice(0, 3000), '', 'a decisão é sua: registre com /change new --approved-by <nome> --targets … <motivo>'].join('\n');
    }
    case '/fork': {
      // PHASE-40 (EVR-039/040): alternativas da mesma tarefa com IAs diferentes; escolha explícita e verificada
      const sch = await import('@aer/scheduler');
      if (a === 'comparar') {
        const rows = await sch.compareFork(engine.store, engine.projectRoot, resolveTaskRef(b));
        return [`alternativas de ${resolveTaskRef(b)} (mesmos requisitos e base):`, ...rows.map((x) => `  ${x.taskId} ${x.provider.padEnd(10)} ${x.state.padEnd(10)} testes: ${x.tests} · ${x.diff} · revisão: ${x.review}`), `escolha com /fork escolher ${resolveTaskRef(b)} <alternativa> [motivo]`].join('\n');
      }
      if (a === 'escolher') {
        const orig = resolveTaskRef(b);
        const alt = resolveTaskRef(rest[0] ?? '');
        const alts = sch.forkAlternatives(engine.store, orig);
        if (!alts.includes(alt)) return `${alt} não é alternativa de ${orig} (${alts.join(', ') || 'sem fork'})`;
        const t = engine.store.getTask(alt)!;
        if (t.state !== 'REVIEW' && t.state !== 'APPROVED') return `${alt} está ${t.state}; a alternativa precisa estar pronta (REVIEW) para ser escolhida`;
        const { currentBranch } = await import('@aer/git-bridge');
        const target = await currentBranch(engine.projectRoot);
        const cfg = chat.config();
        const check = await sch.simulateIntegration(engine.store, engine.projectRoot, [alt], { target, platform: engine.platform, ...(cfg.testCommand ? { testCommand: cfg.testCommand } : {}), testsApproved: chat.testApproved(cfg.testCommand) });
        engine.mutate(() => undefined);
        if (!check.ok) return `escolha recusada: ${check.reason}. Nada foi integrado.`;
        if (t.state === 'REVIEW') engine.mutate((s) => s.transitionTask(alt, 'APPROVED', s.getTask(alt)!.version, `escolhida no fork de ${orig}`));
        const m = await sch.mergeTask(engine.store, engine.projectRoot, alt, { ownerId: `ases:${process.pid}`, target });
        if (m.status === 'CONFLICT') return `${alt}: conflito em ${m.files.join(', ')}; resolva e escolha de novo`;
        const rejected = engine.mutate((s) => sch.closeFork(s, orig, alt, rest.slice(1).join(' ') || 'escolha do usuário'));
        return `${alt} escolhida e integrada (${m.commit.slice(0, 12)}); rejeitadas: ${rejected.join(', ')} (branches mantidas para auditoria); ${orig} encerrada`;
      }
      const id = resolveTaskRef(a);
      const providers = (b ?? '').split(',').map((p) => p.trim()).filter(Boolean);
      const unknown = providers.filter((p) => !(p in engine.providers));
      if (unknown.length) return `IA desconhecida: ${unknown.join(', ')}`;
      const alts = engine.mutate((s) => sch.createFork(s, id, providers));
      for (const x of alts) engine.mutate((s) => s.transitionTask(x, 'READY', s.getTask(x)!.version, `fork de ${id}`));
      return `${id} virou ${alts.length} alternativas: ${alts.join(', ')} (uma por IA, mesmos requisitos). Rode com /run (${providers.filter((p) => !p.startsWith('simulator')).length ? `/run --consent ${providers.filter((p) => !p.startsWith('simulator')).join(',')}` : '/run'}), compare com /fork comparar ${id} e escolha com /fork escolher ${id} <alternativa>`;
    }
    case '/indice':
    case '/busca':
    case '/simbolo':
    case '/impacto':
    case '/grafo': {
      // PHASE-39 (EVO-08): índice local do código, incremental pelo hash do git; nada sai da máquina
      const ci = await import('./code-index.ts');
      if (cmd === '/indice' && a === 'apagar') {
        const { rmSync } = await import('node:fs');
        rmSync(path.join(engine.projectRoot, '.ases', 'index'), { recursive: true, force: true });
        return 'índice apagado (é só um cache local; volta a ser montado quando você usar /busca, /simbolo, /impacto ou /grafo)';
      }
      const t0 = Date.now();
      const { index, reread, removed } = ci.updateIndex(engine.projectRoot);
      const files = Object.keys(index.files).length;
      const cite = (h: { file: string; line: number; blob: string }) => `${h.file}:${h.line} @${h.blob.slice(0, 8)}`;
      if (cmd === '/indice') return `índice: ${files} arquivo(s), ${Object.values(index.files).reduce((n, e) => n + e.symbols.length, 0)} símbolo(s) · relidos ${reread}, removidos ${removed} · ${Date.now() - t0} ms · commit ${index.commit?.slice(0, 12) ?? '—'} · /indice apagar remove`;
      const q = [a, b, ...rest].filter(Boolean).join(' ');
      if (!q) return `uso: ${cmd} <${cmd === '/grafo' ? 'REQ-…' : cmd === '/impacto' ? 'caminho/do/arquivo' : 'texto'}>`;
      if (cmd === '/busca') {
        const hits = ci.search(engine.projectRoot, index, q);
        return hits.length ? [`${hits.length} resultado(s) para "${q}" (arquivo:linha @hash):`, ...hits.map((h) => `  ${cite(h)}  ${h.text}`)].join('\n') : `nada encontrado para "${q}"`;
      }
      if (cmd === '/simbolo') {
        const s = ci.findSymbol(index, q);
        return s.length ? s.map((x) => `  ${x.kind.padEnd(8)} ${x.name}  ${cite(x)}`).join('\n') : `símbolo não encontrado: ${q}`;
      }
      if (cmd === '/impacto') {
        const who = ci.importers(index, q.replace(/^\.\//, ''));
        return who.length ? [`quem importa ${q} (${who.length}):`, ...who.map((f) => `  ${f}`)].join('\n') : `nenhum arquivo importa ${q} (busca por import relativo)`;
      }
      const refs = ci.requirementRefs(index, q.toUpperCase());
      const tasks = engine.store.listTasks().filter((t) => t.reqs.includes(q.toUpperCase()));
      return [`${q.toUpperCase()} no código (citado no texto, extraído): ${refs.length ? '' : 'nenhuma citação'}`, ...refs.map((r) => `  ${cite(r)}`),
        `${q.toUpperCase()} nas tarefas (ligação manual): ${tasks.length ? tasks.map((t) => `${t.id} ${t.state}`).join(', ') : 'nenhuma'}`].join('\n');
    }
    case '/hooks': {
      // PHASE-38 (EVR-029/031): hooks do projeto (.ases/hooks.json), só rodam aprovados pelo hash exato
      const { HOOK_EVENTS, HOOKS_SCHEMA, hookStates } = await import('@aer/scheduler');
      const { states, problems } = hookStates(engine.projectRoot, engine.store);
      if (a === 'aprovar' || a === 'revogar') {
        const h = states.find((x) => x.decl.id === b);
        if (!h) return `hook desconhecido: ${b || '?'} (veja /hooks)`;
        engine.mutate((s) => s.appendEvent({ eventType: a === 'aprovar' ? 'HookApproved' : 'HookRevoked', payload: { id: h.decl.id, sha256: h.sha256, event: h.decl.event, argv: h.decl.argv, by: 'user' } }));
        return a === 'aprovar' ? `${h.decl.id} aprovado (${h.decl.event}: ${h.decl.argv.join(' ')}) · hash ${h.sha256.slice(0, 12)}; se a declaração ou o script mudar, volta a pendente` : `${h.decl.id} revogado: não roda mais`;
      }
      return [
        `eventos (${HOOKS_SCHEMA}): ${Object.entries(HOOK_EVENTS).map(([k, v]) => `${k}${v.supported ? (v.blocking ? ' (veta)' : ' (registra)') : ' (não interceptável)'}`).join(' · ')}`,
        states.length ? states.map((x) => `  ${x.decl.id.padEnd(20)} ${x.state.padEnd(8)} ${x.decl.event}: ${x.decl.argv.join(' ')}${x.problem ? ` · ${x.problem}` : ''}`).join('\n') : '  nenhum hook em .ases/hooks.json',
        ...problems.map((p) => `  problema: ${p}`),
        '/hooks aprovar <id> · /hooks revogar <id> · nada do repositório roda sem aprovação',
      ].join('\n');
    }
    case '/conformidade': {
      // PHASE-37 (EVR-025/026/028): requisito → tarefa → commit → teste → revisão → evidência, com estado verificável
      const { conformity, conformityMarkdown } = await import('./conformity.ts');
      const r = conformity(engine.store, engine.projectRoot);
      const rel = '.ases/reports/conformidade.md';
      const { mkdirSync, writeFileSync } = await import('node:fs');
      mkdirSync(path.join(engine.projectRoot, '.ases', 'reports'), { recursive: true });
      writeFileSync(path.join(engine.projectRoot, rel), conformityMarkdown(r, new Date().toISOString()));
      const worst = r.rows.filter((x) => x.status === 'FAIL' || x.status === 'BLOCKED').slice(0, 8);
      return [`conformidade: PASS ${r.totals.PASS} · FAIL ${r.totals.FAIL} · BLOCKED ${r.totals.BLOCKED} · UNKNOWN ${r.totals.UNKNOWN} (relatório em ${rel})`,
        ...worst.map((x) => `  ${x.id} ${x.status}: ${x.reason}`),
        r.tampered.length ? `  registros adulterados: ${r.tampered.map((e) => e.path).join(', ')}` : '',
        r.stale.length ? `  evidências desatualizadas (não contam como prova): ${r.stale.length}` : '',
        r.orphanTasks.length ? `  tarefas sem requisito: ${r.orphanTasks.join(', ')}` : ''].filter(Boolean).join('\n');
    }
    case '/passaporte': {
      // PHASE-34 (EVO-03, ADR-0021): exportar/importar o estado para outra IA ou máquina continuar
      const { buildPassport, parsePassport, passportContext, staleness, writePassport, PassportError } = await import('./passport.ts');
      const build = async () => buildPassport({ root: engine.projectRoot, store: engine.store, app: VERSIONS.app, projectName: engine.info.name, conversationId: (await chat.conversation()).id });
      try {
        if (a === 'exportar' || a === 'export') {
          const p = await build();
          const file = writePassport(engine.projectRoot, p, b || undefined);
          engine.mutate((s) => s.appendEvent({ eventType: 'PassportExported', payload: { file: path.relative(engine.projectRoot, file), integrity: p.integrity, trimmed: p.manifest.trimmed } }));
          return `passaporte gravado em ${path.relative(engine.projectRoot, file)} (${p.projectState.tasks.filter((t) => t.state !== 'COMPLETED' && t.state !== 'CANCELLED').length} tarefa(s) em aberto, ${p.relevantFiles.length} arquivo(s) citados${p.manifest.trimmed.length ? `; compactado: ${p.manifest.trimmed.join(', ')}` : ''}). Leve o arquivo e rode /passaporte importar <arquivo> lá.`;
        }
        if (a === 'importar' || a === 'import') {
          if (!b) return 'uso: /passaporte importar <arquivo>';
          const file = path.resolve(engine.projectRoot, b);
          const p = parsePassport(readFileSync(file, 'utf8'));
          const st = staleness(engine.projectRoot, engine.store.projectId, p);
          chat.importedContext = passportContext(p, st);
          engine.mutate((s) => s.appendEvent({ eventType: 'PassportImported', payload: { from: p.manifest.projectName, projectId: p.manifest.projectId, createdAt: p.manifest.createdAt, integrity: p.integrity, sameProject: st.sameProject, headMoved: st.headMoved, changedFiles: st.changedFiles.length } }));
          return [`passaporte de ${p.manifest.projectName} (${p.manifest.createdAt}) conferido: integridade ok.`,
            st.sameProject ? '' : 'atenção: é de OUTRO projeto (o contexto entra só como referência).',
            st.headMoved ? `o projeto andou desde a exportação${st.baseKnown ? '' : ' (o commit base não existe aqui)'}.` : '',
            st.changedFiles.length ? `${st.changedFiles.length} arquivo(s) mudaram desde então: ${st.changedFiles.slice(0, 8).join(', ')}` : '',
            'O contexto vai junto da sua próxima mensagem à IA principal. Nada do histórico foi alterado e nenhuma permissão foi dada.'].filter(Boolean).join('\n');
        }
        const p = await build();
        const open = p.projectState.tasks.filter((t) => t.state !== 'COMPLETED' && t.state !== 'CANCELLED');
        return [`passaporte deste projeto (não gravado): ${open.length} tarefa(s) em aberto, ${p.requirements.length} critério(s) de aceite, ${p.decisions.length} decisão(ões), ${p.lessons.length} lição(ões), ${p.checks.openIssues.length} problema(s) aberto(s), ${p.relevantFiles.length} arquivo(s) citados`,
          '/passaporte exportar grava · /passaporte importar <arquivo> traz o de outra máquina ou IA'].join('\n');
      } catch (err) {
        if (err instanceof PassportError) return `passaporte recusado (${err.code}): ${err.message}`;
        if ((err as NodeJS.ErrnoException).code === 'ENOENT') return `arquivo não encontrado: ${b}`;
        throw err;
      }
    }
    case '/fila': {
      // PHASE-32 (EVR-010): o que ficou na fila quando o ases fechou; nada é reenviado sem pedir
      const left = chat.leftover;
      if (a === 'limpar') {
        const n = left.length;
        chat.leftover = [];
        return n ? `${n} mensagem(ns) da fila descartada(s)` : 'a fila está vazia';
      }
      if (a === 'reenviar') {
        if (!left.length) return 'a fila está vazia';
        const msgs = [...left];
        chat.leftover = [];
        const out: string[] = [];
        for (const m of msgs) out.push(await chatMessage(engine, m));
        return out.join('\n\n');
      }
      return left.length ? `${left.length} mensagem(ns) ficaram na fila quando o ases fechou:\n${left.map((m, i) => `  ${i + 1}. ${m.split('\n')[0]!.slice(0, 100)}`).join('\n')}\n/fila reenviar manda para a IA · /fila limpar descarta` : 'a fila está vazia';
    }
    case '/verificar': {
      // PHASE-26/27 (verify/replay e cadeia): o estado do banco tem de ser o que o histórico diz
      const { chainPin, setChainPin } = await import('@aer/project-store');
      const pid = engine.store.projectId;
      if (a === 'fixar') {
        const head = engine.store.chainHead();
        setChainPin(pid, head);
        return `ponto fixado no evento ${head.seq} (${head.hash.slice(0, 12)}…), guardado na sua configuração pessoal, fora do projeto. Daqui em diante /verificar avisa se o histórico até ali for reescrito.`;
      }
      const pin = chainPin(pid);
      const r = engine.store.verifyState(pin ? { pin } : {});
      if (r.problems.length) return [`Verificação: ${r.problems.length} problema(s) · ${r.events} eventos · ${r.checked} itens conferidos`, ...r.problems.slice(0, 20).map((p) => `  ${p}`), 'Algo foi alterado fora do ASES (edição manual ou arquivo corrompido). Restaure de um backup em .ases/ ou peça ajuda.'].join('\n');
      return [
        `Verificação: OK · ${r.events} eventos · ${r.checked} itens conferidos com o histórico (fases, tarefas, lições, problemas) · sequência e hashes íntegros`,
        `cadeia de integridade íntegra até o evento ${r.head.seq} (${r.head.hash.slice(0, 12)}…)`,
        pin ? `ponto fixado em ${pin.seq} confere` : 'dica: /verificar fixar guarda o elo atual fora do projeto, para detectar até reescrita completa do histórico',
      ].join('\n');
    }
    case '/problemas': {
      // PHASE-27 (issues): bloqueios viram problemas com sintoma e como reproduzir
      const all = engine.store.listIssues();
      if (!all.length) return 'nenhum problema registrado. Bloqueios nos planos viram problemas sozinhos; /problema <título> :: <sintoma> [:: como reproduzir] registra um.';
      return all.map((x) => [`${x.id} ${x.state} · ${x.title}${x.taskId ? ` (${x.taskId})` : ''}`, `    sintoma: ${x.symptom}`, ...(x.repro ? [`    reproduzir: ${x.repro}`] : []), ...(x.resolution ? [`    resolvido por ${x.resolvedBy}: ${x.resolution}`] : [])].join('\n'))
        .concat(all.some((x) => x.state === 'OPEN') ? ['/problema corrigir ISS-0001 pede a correção à principal · /problema resolver ISS-0001 <como> fecha'] : []).join('\n');
    }
    case '/problema': {
      const who = os.userInfo().username || 'responsável';
      try {
        if (a === 'resolver' && /^ISS-\d{4,}$/.test(b)) {
          const how = rest.join(' ').trim();
          if (!how) return `uso: /problema resolver ${b} <como foi resolvido>`;
          engine.mutate((s) => s.resolveIssue(b, how, who));
          return `${b} resolvido por ${who}: ${how}`;
        }
        if (a === 'corrigir' && /^ISS-\d{4,}$/.test(b)) {
          const x = engine.store.listIssues().find((i) => i.id === b);
          if (!x) return `erro NOT_FOUND: ${b} não existe`;
          if (x.state !== 'OPEN') return `${b} já está resolvido`;
          // o problema vira pedido à principal, que planeja a correção; fechar é decisão sua
          const out = await chatMessage(engine, `Corrija o problema ${x.id}: ${x.title}.\nSintoma: ${x.symptom}${x.repro ? `\nComo reproduzir: ${x.repro}` : ''}${x.taskId ? `\nOrigem: ${x.taskId}` : ''}\nSe for grande, divida em tarefas. No fim, diga como confirmar que foi resolvido.`);
          return `${out}\nDepois de conferir: /problema resolver ${x.id} <como foi resolvido>`;
        }
        const [title = '', symptom = '', repro = ''] = args.join(' ').split('::').map((p) => p.trim());
        if (!title || !symptom) return 'uso: /problema <título> :: <sintoma> [:: como reproduzir] · /problema resolver ISS-0001 <como> · /problema corrigir ISS-0001 · /problemas';
        const id = engine.mutate((s) => s.reportIssue({ title, symptom, ...(repro ? { repro } : {}) }));
        return `${id} registrado. /problema corrigir ${id} pede a correção à principal.`;
      } catch (err) {
        return `erro ${(err as { code?: string }).code ?? ''}: ${(err as Error).message}`;
      }
    }
    case '/metricas':
      return metricsText(engine.store.eventsSince(0, 1_000_000));
    case '/licoes': {
      // PHASE-25: as lições ACTIVE entram nas instruções de toda tarefa e da principal
      const all = engine.store.listLessons();
      return all.length ? all.map((l) => `${l.id} ${l.state} · ${l.text}${l.state === 'PROPOSED' ? ` (sugerida em ${l.source ?? '?'}; /licao aprovar ${l.id})` : l.approvedBy ? ` (aprovada por ${l.approvedBy})` : ''}`).join('\n') : 'nenhuma lição ainda. /licao <texto> registra uma (ex.: /licao sempre rode os testes antes de entregar)';
    }
    case '/licao': {
      const who = os.userInfo().username || 'responsável';
      try {
        if ((a === 'arquivar' || a === 'aprovar') && /^LES-\d{4,}$/.test(b)) {
          engine.mutate((s) => s.setLessonState(b, a === 'aprovar' ? 'ACTIVE' : 'ARCHIVED', who));
          return `${b} ${a === 'aprovar' ? 'aprovada: entra nas próximas tarefas' : 'arquivada: sai das instruções das IAs'}`;
        }
        const text = args.join(' ').trim();
        if (!text) return 'uso: /licao <texto> · /licao arquivar LES-0001 · /licao aprovar LES-0001 · /licoes';
        const id = engine.mutate((s) => s.addLesson({ text, source: 'chat' }));
        engine.mutate((s) => s.setLessonState(id, 'ACTIVE', who)); // quem digita é o responsável: já fica aprovada
        return `${id} aprovada por ${who}: entra nas instruções de toda tarefa e da principal (/licoes, /licao arquivar ${id})`;
      } catch (err) {
        return `erro ${(err as { code?: string }).code ?? ''}: ${(err as Error).message}`;
      }
    }
    case '/sincronizar':
      return syncCommand(engine.projectRoot, a, b);
    case '/conectar':
      return connectCommand(a);
    case '/modelo': {
      const { chosenModels, setChosenModel } = await import('@aer/project-store');
      const real = Object.keys(engine.providers).filter((p) => !p.startsWith('simulator'));
      if (!a) {
        const cur = chosenModels();
        return ['Modelo de cada IA (na TUI, /modelo abre a lista com ← → ↑ ↓ e Espaço):', ...real.map((p) => `  ${p.padEnd(10)} ${cur[p] ?? 'padrão (o da própria IA)'}`), 'mude com /modelo <ia> <modelo> · /modelo <ia> lista os modelos · /modelo <ia> padrão volta ao da IA'].join('\n');
      }
      if (!real.includes(a)) return `IA desconhecida: ${a} (use uma de: ${real.join(', ')})`;
      const list = await chat.models(a);
      const name = [b, ...rest].join(' ').trim();
      if (!name) return [`${a} · lista: ${list.source}${list.note ? ` · ${list.note}` : ''}`, ...list.models.slice(0, 60).map((m) => `  ${m.id}${m.name !== m.id ? `  ${m.name}` : ''}`)].join('\n');
      if (!list.canSet) return `${a}: ${list.note ?? 'sem troca de modelo pelo AER'}`.replace(/^opencode: o OpenCode/, 'opencode: o OpenCode');
      if (name === 'padrão' || name === 'padrao' || name === 'default') {
        setChosenModel(a, null);
        return `${a}: padrão (o modelo configurado na própria IA)`;
      }
      if (!/^[A-Za-z0-9][A-Za-z0-9._/,:@+-]{0,120}$/.test(name)) return `nome de modelo inválido: ${name}`;
      setChosenModel(a, name);
      return `${a}: ${name} (vale para a principal e para as tarefas desta IA; fica na sua config pessoal)`;
    }
    case '/ia': {
      const c = await chat.conversation();
      if (!a) return `principal: ${c.main} · modo: ${c.mode} · troque com /ia <nome> (${Object.keys(engine.providers).join(', ')})`;
      if (!(a in engine.providers)) return `IA desconhecida: ${a} (use uma de: ${Object.keys(engine.providers).join(', ')})`;
      engine.mutate((s) => s.setMainProvider(c.id, a));
      const p = (await chat.probeAll())[a];
      const warn = p && p.availability !== 'READY' ? ` (atenção: ${a} está ${p.availability})` : '';
      const consent = engine.providers[a]!.requiresConsent && !chat.consent.has(a) ? ` · autorize a sua conta com /config consentir ${a}` : '';
      return `principal agora: ${a}${warn}${consent}`;
    }
    case '/ias': {
      const p = await chat.probeAll(true);
      const c = await chat.conversation();
      const busy = new Set(engine.store.listTasks().filter((t) => t.state === 'RUNNING' && t.provider).map((t) => t.provider!.split(':')[0]));
      return Object.entries(p).map(([id, r]) => `  ${id.padEnd(12)} ${r.availability.padEnd(18)} ${r.version ?? ''}${id === c.main ? ' · principal' : ''}${busy.has(id) ? ' · ocupada' : ''}${engine.providers[id]!.requiresConsent ? (chat.consent.has(id) ? ' · autorizada' : ' · precisa de /config consentir') : ' · SIMULADA'}`).join('\n');
    }
    case '/plano': {
      const c = await chat.conversation();
      const p = await chat.pendingPlan();
      if (!a) return p ? formatPlan(p) : 'nenhum plano pendente (peça algo grande no chat)';
      if (!p) return 'nenhum plano pendente';
      if (a === 'executar' || a === 'go') {
        if (!(await repoRoot(engine.projectRoot).then(() => true, () => false))) return 'erro NOT_A_REPO: planos em paralelo precisam de Git nesta pasta (cada IA trabalha numa cópia). Rode `git init` e faça um primeiro commit, ou escolha uma pasta de projeto com Git. A conversa com a principal continua funcionando.';
        engine.mutate((s) => s.decidePlan(p.id, 'approved', 'user'));
        return runPlanText(engine, p.id);
      }
      if (a === 'editar' || a === 'edit') {
        const i = Number(b) - 1;
        if (!p.tasks[i]) return `item ${b} não existe no plano`;
        const tasks: PlannedTask[] = p.tasks.map((t) => ({ ...t }));
        for (const kv of rest) {
          const [k, ...v] = kv.split('=');
          if (k === 'provider' && v.length) tasks[i]!.provider = v.join('=');
          else if (k === 'title' && v.length) tasks[i]!.title = v.join('=');
          else return `uso: /plano editar <n> provider=<ia> | title=<texto>`;
        }
        if (!(tasks[i]!.provider in engine.providers)) return `IA desconhecida: ${tasks[i]!.provider}`;
        const id = engine.mutate((s) => {
          s.decidePlan(p.id, 'cancelled', 'user (edição)');
          return s.proposePlan(c.id, tasks, p.reasons.map((r, k) => (k === i ? `${tasks[i]!.provider}: escolhida pelo usuário` : r)));
        });
        return formatPlan(engine.store.getPlan(id)!);
      }
      return 'uso: /plano | /plano executar | /plano editar <n> provider=<ia>';
    }
    case '/auto': {
      const c = await chat.conversation();
      const mode: ChatMode = c.mode === 'auto' ? 'manual' : 'auto';
      engine.mutate((s) => s.setConversationMode(c.id, mode));
      return mode === 'auto' ? 'modo automático ligado: planos rodam sem perguntar (as autorizações por IA continuam valendo)' : 'modo automático desligado: cada plano pergunta antes';
    }
    case '/tarefas': {
      const t = await chat.tasks();
      return t.length ? t.map((x) => `  ${x.id} ${(x.provider ?? '—').padEnd(14)} ${x.state.padEnd(10)} ${x.title}`).join('\n') : 'nenhuma tarefa nesta conversa ainda';
    }
    case '/aceitar': {
      // PHASE-36 (EVR-024): /aceitar TAR-… --arquivos a.ts,b.ts integra só esses arquivos da tarefa
      const all = [a, b, ...rest].filter(Boolean);
      const fi = all.indexOf('--arquivos');
      const files = fi >= 0 ? (all[fi + 1] ?? '').split(',').map((f) => f.trim()).filter(Boolean) : undefined;
      if (fi >= 0 && (!a || a === '--arquivos' || !files?.length)) return 'uso: /aceitar TAR-XXXX --arquivos caminho1,caminho2';
      // PHASE-37 (EVR-028): aceitar apesar de revisão reprovada/achado crítico exige o motivo, que fica no histórico
      const ri = all.indexOf('--assumo-risco');
      const risk = ri >= 0 ? all.slice(ri + 1).filter((x) => !x.startsWith('--')).join(' ').trim() : undefined;
      if (ri >= 0 && !risk) return 'uso: /aceitar TAR-XXXX --assumo-risco <motivo da decisão>';
      return (await chat.accept(a && !a.startsWith('--') ? resolveTaskRef(a) : undefined, files, risk)).join('\n');
    }
    case '/refazer': {
      const id = resolveTaskRef(a);
      const why = [b, ...rest].join(' ').trim() || 'refazer a pedido do usuário';
      const t = engine.store.getTask(id);
      if (!t || t.state !== 'REVIEW') return `${id} precisa estar em REVIEW para refazer`;
      const { handoffTask } = await import('@aer/scheduler');
      engine.mutate((s) => s.appendEvent({ eventType: 'TaskReworkRequested', phaseId: t.phaseId, taskId: id, payload: { reason: why, by: 'user' } }));
      await handoffTask(chat.deps(), id, t.provider ?? '', `refação pedida pelo usuário: ${why}`);
      return `${id} volta para ${t.provider}: ${why} · rode /plano executar ou /run para continuar`;
    }
    case '/trocar': {
      const id = resolveTaskRef(a);
      if (!(b in engine.providers)) return `IA desconhecida: ${b}`;
      const t = engine.store.getTask(id);
      if (!t) return `tarefa ${id} não encontrada`;
      if (['PLANNED', 'READY'].includes(t.state)) {
        engine.mutate((s) => s.setTaskProvider(id, b));
        return `${id} agora é de ${b}`;
      }
      const { handoffTask } = await import('@aer/scheduler');
      await handoffTask(chat.deps(), id, b, `troca pedida pelo usuário`);
      return `${id}: ${t.provider} → ${b} (handoff gravado; nada se perde)`;
    }
    case '/desfazer':
      return chat.undo();
    case '/parar': {
      const running = engine.runningTasks;
      const aborted = engine.abortExclusive();
      for (const id of running) engine.cancelTask(id);
      const turn = chat.stopTurn();
      const what = [...running, ...(aborted ? ['plano em execução'] : [])];
      const turnRunning = await Promise.race([turn, new Promise<boolean>((r) => setTimeout(() => r(true), 50))]);
      if (turnRunning) what.push('turno da principal');
      return what.length ? `parando: ${what.join(', ')} (os processos das IAs são encerrados)` : 'nada em execução';
    }
    case '/nova':
      return `nova conversa ${chat.newConversation()}`;
    case '/config':
      return config(engine, chat, a, b, rest);
    case '/atualizar': {
      const { runUpdate } = await import('./update.ts');
      const { realpathSync } = await import('node:fs');
      const r = await runUpdate({ current: VERSIONS.app, check: a === '--check' || a === 'verificar', running: engine.runningTasks.length, binPath: realpathSync(process.argv[1] ?? '.') });
      return r.message;
    }
    default:
      return `comando desconhecido: ${cmd}`;
  }
}

function config(engine: Engine, chat: ChatSession, a: string, b: string, rest: string[]): string {
  const root = engine.projectRoot;
  const cfg = chat.config();
  switch (a) {
    case '':
      return [`principal: ${cfg.main ?? '(primeira IA pronta)'} (${cfg.sources.main})`, `modo: ${cfg.mode} (${cfg.sources.mode})`,
        `limites: ${Object.entries(cfg.limits).map(([k, v]) => `${k}=${v}`).join(' ') || '1 por IA'} (${cfg.sources.limits})`, `revisão cruzada: ${cfg.crossReview ? 'ligada' : 'desligada'} (${cfg.sources.crossReview})`,
        `comando de teste: ${cfg.testCommand ? `${cfg.testCommand.join(' ')} (${chat.testApproved(cfg.testCommand) ? 'autorizado' : `não autorizado; confirme com /config teste ${cfg.testCommand.join(' ')}`})` : 'nenhum'} [${cfg.sources.testCommand}]`, `autorizadas: ${[...chat.consent].join(', ') || 'nenhuma'}`, `atualização: ${updatePrefs().mode} (config pessoal)`,
        'mude com: /config consentir|revogar <ia> · limite <ia> <n> · revisão on|off · teste <comando…> · modo manual|auto|hybrid · principal <ia> · tema <t> · logo <l> · atualizacao auto|avisar|off'].join('\n');
    case 'consentir': {
      if (b === 'todas' || b === 'all') {
        chat.setConsentAll(true);
        return 'todas as IAs instaladas autorizadas neste computador: elas usam a SUA conta e cota (desligue com /config revogar todas)';
      }
      if (!(b in engine.providers)) return `IA desconhecida: ${b}`;
      if (!engine.providers[b]!.requiresConsent) return `${b} é simulada e não precisa de autorização`;
      chat.grantConsent(b, rest.includes('--save'));
      return `${b} autorizada nesta sessão${rest.includes('--save') ? ' e lembrada neste computador' : ''}: ela usa a SUA conta e a sua cota de ${b}`;
    }
    case 'revogar':
      if (b === 'todas' || b === 'all') {
        chat.setConsentAll(false);
        return 'todas as IAs revogadas: cada uma volta a pedir autorização (a sua conta e cota)';
      }
      chat.revokeConsent(b);
      return `${b} revogada: não roda mais sem nova autorização`;
    case 'notificacoes':
    case 'notificações': {
      if (b !== 'on' && b !== 'off') return `notificações do sistema: ${notifyEnabled() ? 'ligadas' : 'desligadas'} · uso: /config notificações on|off (só avisos fixos, sem conteúdo do projeto)`;
      setNotify(b === 'on');
      return b === 'on' ? 'notificações ligadas: aviso quando um plano termina ou a principal responde depois de 30 s (texto fixo, sem conteúdo do projeto)' : 'notificações desligadas';
    }
    case 'visual': {
      // PHASE-32 (EVR-011): normal | compacto (sem as linhas de atividade) | debug (eventos técnicos) | iniciante (dicas)
      if (!b) return `modo visual: ${viewMode()} · uso: /config visual ${VIEW_MODES.join('|')}`;
      if (!(VIEW_MODES as readonly string[]).includes(b)) return `modo inválido; use ${VIEW_MODES.join('|')}`;
      setViewMode(b as (typeof VIEW_MODES)[number]);
      return `modo visual: ${b} (config pessoal; vale na hora)`;
    }
    case 'orcamento':
    case 'orçamento': {
      // PHASE-35 (EVR-019): orçamento de cada plano; UNKNOWN (IA que não informa tokens) nunca conta como zero
      const keyMap: Record<string, 'attempts' | 'tokens' | 'minutes'> = { tentativas: 'attempts', tokens: 'tokens', minutos: 'minutes' };
      const cur = { ...(chatConfig(root).budget ?? {}) };
      if (!b) return `orçamento por plano: ${Object.keys(cur).length ? Object.entries(cur).map(([k, v]) => `${({ attempts: 'tentativas', tokens: 'tokens', minutes: 'minutos' } as Record<string, string>)[k]} ${v}`).join(' · ') : 'sem limite (além de 2 trocas e 2 refações por tarefa)'}\nuso: /config orçamento tentativas|tokens|minutos <n|off>`;
      const k = keyMap[b];
      const v = rest[0];
      if (!k || !v) return 'uso: /config orçamento tentativas|tokens|minutos <n|off>';
      if (v === 'off') delete cur[k];
      else {
        const n = Number(v);
        const max = { attempts: 100, tokens: 100_000_000, minutes: 1440 }[k];
        if (!Number.isInteger(n) || n < 1 || n > max) return `valor inválido para ${b}: use 1..${max} ou off`;
        cur[k] = n;
      }
      saveChatConfig('project', root, { budget: cur });
      return `orçamento de ${b}: ${v === 'off' ? 'sem limite' : v} (vale para os próximos planos)`;
    }
    case 'conta': {
      // PHASE-35 (EVR-020): IAs que usam a mesma conta (cota) não se substituem quando a cota acaba
      const accounts = { ...(chatConfig(root).accounts ?? {}) };
      if (!b) return Object.keys(accounts).length ? `contas declaradas: ${Object.entries(accounts).map(([p, g]) => `${p}=${g}`).join(' · ')}` : 'nenhuma conta compartilhada declarada · uso: /config conta <ia> <grupo|nenhum> (ex.: /config conta opencode anthropic)';
      const g = rest[0];
      if (!(b in engine.providers) || !g) return 'uso: /config conta <ia> <grupo|nenhum>';
      if (g === 'nenhum' || g === 'none') delete accounts[b];
      else if (!/^[a-z0-9][a-z0-9._-]{0,40}$/.test(g)) return 'grupo inválido: use letras minúsculas, números, . _ -';
      else accounts[b] = g;
      saveChatConfig('global', undefined, { accounts });
      return g === 'nenhum' || g === 'none' ? `${b}: sem grupo de conta` : `${b} usa a conta "${g}": quando a cota dessa conta acabar, a troca automática não passa para outra IA da mesma conta (config pessoal)`;
    }
    case 'limite': {
      const n = Number(rest[0]);
      if (!(b in engine.providers) || !Number.isInteger(n) || n < 1 || n > 8) return 'uso: /config limite <ia> <1..8> [--sim]';
      if (n > 1 && !rest.includes('--sim')) return `mais de 1 sessão de ${b} ao mesmo tempo depende dos termos da sua conta; confirme com --sim`;
      saveChatConfig('project', root, { limits: { ...cfg.limits, [b]: n } });
      return `${b}: ${n} sess${n > 1 ? 'ões' : 'ão'} ao mesmo tempo`;
    }
    case 'revisão':
    case 'revisao':
      if (b !== 'on' && b !== 'off') return 'uso: /config revisão on|off';
      saveChatConfig('project', root, { crossReview: b === 'on' });
      return `revisão cruzada ${b === 'on' ? 'ligada' : 'desligada'}`;
    case 'teste': {
      const argv = [b, ...rest].filter(Boolean);
      if (!argv.length) return 'uso: /config teste <comando …> (sem shell; ex.: /config teste npm test)';
      saveChatConfig('project', root, { testCommand: argv });
      engine.mutate((s) => s.appendEvent({ eventType: 'ApprovalGranted', payload: { scope: 'chat-test-command', argv, grantedBy: 'user (/config teste)', note: 'roda automaticamente nas tarefas do chat, sem shell' } }));
      return `comando de teste: ${argv.join(' ')} (roda em cada tarefa do chat antes de ela ficar pronta)`;
    }
    case 'modo':
      if (b !== 'manual' && b !== 'auto' && b !== 'hybrid') return 'uso: /config modo manual|auto|hybrid';
      saveChatConfig('project', root, { mode: b });
      return `modo padrão: ${b} (vale para as próximas conversas; /auto muda a atual)`;
    case 'principal':
      if (!(b in engine.providers)) return `IA desconhecida: ${b}`;
      saveChatConfig('project', root, { main: b });
      return `principal padrão: ${b}`;
    case 'tema':
      if (!(THEME_CHOICES as readonly string[]).includes(b)) return `tema inválido; use ${THEME_CHOICES.join('|')}`;
      saveUiConfig('project', root, { theme: b });
      return `tema ${b} gravado; vale na próxima abertura do ases`;
    case 'idioma':
    case 'language':
    case 'lang': {
      // 1.4.0: idioma da interface (config pessoal); "auto" volta ao da máquina
      if (b === 'auto') {
        setLanguagePreference(null);
        setLang(undefined);
        return t('lang.set', { l: `auto (${machineLang() ?? 'pt'})` });
      }
      const l = parseLang(b);
      if (!l) return `idioma: ${lang()} · use /config idioma ${LANGS.join('|')}|auto`;
      setLanguagePreference(l);
      setLang(l);
      return t('lang.set', { l });
    }
    case 'logo':
      if (!(LOGO_MODES as readonly string[]).includes(b)) return `logo inválido; use ${LOGO_MODES.join('|')}`;
      saveUiConfig('project', root, { logo: b });
      return `logo ${b} gravado; vale na próxima abertura do ases`;
    case 'atualizacao':
    case 'atualização': {
      const msg: Record<string, string> = {
        auto: 'atualização automática: uma vez por dia o ases consulta o npm ao abrir e, se houver versão nova, ela se instala sozinha quando você sair',
        avisar: 'atualização: só avisa quando houver versão nova; você instala com /atualizar',
        off: 'atualização desligada: o ases não consulta o npm sozinho (use /atualizar quando quiser)',
      };
      if (!msg[b]) return 'uso: /config atualizacao auto|avisar|off';
      setUpdatePrefs({ mode: b });
      return msg[b];
    }
    default:
      return 'uso: /config [consentir|revogar|limite|revisão|teste|modo|principal|tema|logo|idioma|atualizacao]';
  }
}

/** /sincronizar [github|nuvem [remoto]|ambos|desligar|status]: escolhe os destinos e envia o projeto (1.4.0). */
export async function syncCommand(root: string, a: string, b: string, run?: import('./sync.ts').Run): Promise<string> {
  const sync = await import('./sync.ts');
  const { projectSync, setPreferredCloudRemote } = await import('@aer/project-store');
  const cur = projectSync(root);
  const status = () => {
    const c = projectSync(root);
    return [`sincronização: ${c.targets.length ? c.targets.map((t) => (t === 'github' ? `GitHub (${c.github ?? 'repositório criado no 1º envio'})` : `nuvem (${c.cloud ?? '?'})`)).join(' + ') : 'desligada'}`,
      'escolha: /sincronizar github | nuvem [remoto:] | ambos | desligar · sem argumento envia agora (e o ases envia sozinho ao sair)'].join('\n');
  };
  const op = a.toLowerCase();
  if (op === 'status') return status();
  if (op === 'desligar' || op === 'off') {
    sync.enableSync(root, [], undefined);
    return 'sincronização desligada (nada foi apagado no GitHub nem na nuvem)';
  }
  if (!op) return cur.targets.length ? sync.syncProject(root, run).join('\n') : status();
  const want: ('github' | 'cloud')[] = op === 'github' ? ['github'] : op === 'nuvem' || op === 'cloud' || op === 'nube' ? ['cloud'] : op === 'ambos' || op === 'both' ? ['github', 'cloud'] : [];
  if (!want.length) return status();
  const problems: string[] = [];
  if (want.includes('github') && !sync.githubReady(run)) problems.push('GitHub: faça login com `gh auth login` no terminal');
  let remote: string | undefined;
  if (want.includes('cloud')) {
    const remotes = sync.cloudRemotes(run);
    if (remotes === undefined) problems.push('nuvem: instale o rclone (https://rclone.org/install) e rode `rclone config` para logar no Google Drive, OneDrive, Mega…');
    else if (b && !remotes.includes(b.endsWith(':') ? b : `${b}:`)) problems.push(`nuvem: remoto ${b} não existe (tem: ${remotes.join(' ') || 'nenhum; rode `rclone config`'})`);
    else {
      remote = b ? (b.endsWith(':') ? b : `${b}:`) : sync.pickCloudRemote(remotes);
      if (!remote) problems.push('nuvem: nenhum remoto; rode `rclone config` e faça login na sua nuvem');
      else if (b) setPreferredCloudRemote(remote);
    }
  }
  if (problems.length) return problems.join('\n');
  sync.enableSync(root, want, remote);
  return [status(), ...sync.syncProject(root, run)].join('\n');
}

/** /conectar [google|onedrive|dropbox]: login na nuvem pelo navegador; vira a nuvem padrão (1.4.0). */
export async function connectCommand(which: string, connect?: typeof import('./sync.ts').connectCloud): Promise<string> {
  const sync = await import('./sync.ts');
  const { setPreferredCloudRemote } = await import('@aer/project-store');
  const id = ({ google: 'google', drive: 'google', gdrive: 'google', 'google-drive': 'google', onedrive: 'onedrive', dropbox: 'dropbox' } as Record<string, 'google' | 'onedrive' | 'dropbox'>)[which.toLowerCase()];
  if (!id) return [`uso: /conectar ${sync.CLOUD_PROVIDERS.map((c) => c.id).join(' | ')}  (abre o navegador para você entrar na sua conta)`,
    'Mega e outras com senha: rode `rclone config` no terminal (o AER não digita senhas).'].join('\n');
  try {
    const r = await (connect ?? sync.connectCloud)(id);
    setPreferredCloudRemote(r.remote);
    return `${r.label} conectado (${r.remote}). Para enviar este projeto: /sincronizar nuvem (ou ambos, com o GitHub)`;
  } catch (err) {
    return `não conectei: ${(err as Error).message}`;
  }
}
