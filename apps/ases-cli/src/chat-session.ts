import { git, currentBranch, repoRoot, restoreFromPoint } from '@aer/git-bridge';
import type { ConversationRow, PlanRow, PlannedTask } from '@aer/persistence';
import { chatConfig, chosenModels, consentAllGranted, setConsentAll, type ChatConfig, type ChatMode } from '@aer/project-store';
import type { AgentStreamEvent, ProviderProbeResult } from '@aer/provider-sdk';
import { ChatQueue, runHooks, executePlan, mergeTask, selectiveBranch, simulateIntegration, runChatTurn, summaryMessage, type ChatTurnResult, type PlanProgress, type PlanResult, type WorkerDeps } from '@aer/scheduler';
import type { Engine } from './engine.ts';
import { loadQueue, saveQueue } from './prompt-history.ts';
import { notify } from './notify.ts';

// PHASE-18: a sessão de chat do `ases`. Guarda o consentimento por IA desta sessão, a fila de turnos da principal
// e liga os planos aprovados à execução em paralelo (executePlan) e ao resumo final.

const ORDER = ['claude', 'codex', 'kimi', 'opencode', 'google', 'cursor', 'grok', 'muse', 'simulator'];

/** IA + modelo escolhido em /modelo (`claude` → `claude:opus`); uma escolha explícita (`claude:sonnet`) vence; simuladores não têm modelo. */
export function withModel(spec: string, chosen: Readonly<Record<string, string>>): string {
  if (spec.includes(':') || spec.startsWith('simulator')) return spec;
  return chosen[spec] ? `${spec}:${chosen[spec]}` : spec;
}

/** O plano espera o usuário (`ask`) ou roda direto (`run`). */
export function decidePlanMode(mode: ChatMode, plan: { tasks: Pick<PlannedTask, 'provider'>[] }, consented: ReadonlySet<string>): 'ask' | 'run' {
  if (mode === 'manual') return 'ask';
  if (mode === 'auto') return 'run';
  const ok = plan.tasks.every((t) => t.provider.startsWith('simulator') || consented.has(t.provider));
  return ok && plan.tasks.length <= 3 ? 'run' : 'ask';
}

export interface ChatEvents {
  onAgentEvent?: (e: AgentStreamEvent) => void;
  onProgress?: (p: PlanProgress) => void;
}

export class ChatSession {
  readonly consent = new Set<string>();
  private probes: Record<string, ProviderProbeResult> | undefined;
  private readonly queue: ChatQueue;
  private events: ChatEvents = {};
  private readonly engine: Engine;

  /** PHASE-32 (EVR-010): mensagens que ficaram na fila quando o ases fechou (para /fila reenviar ou limpar) */
  leftover: string[];
  /** PHASE-34 (EVO-03): contexto de um passaporte importado; entra uma vez, na próxima mensagem à principal */
  importedContext: string | undefined;
  private queued: string[] = [];
  /** PHASE-32 (EVR-012): imagens de cada mensagem na fila */
  private imagesFor = new Map<string, string[]>();
  private turnAbort: AbortController | undefined;
  private currentTurn: Promise<unknown> | undefined;

  constructor(engine: Engine) {
    this.engine = engine;
    // autorizações lembradas vêm do banco LOCAL (não versionado), nunca do CONFIG.json que viaja pelo Git
    for (const e of this.events_('provider-session')) {
      if (e.payload.persist !== true) continue;
      if (e.eventType === 'ApprovalGranted') this.consent.add(String(e.payload.providerId));
      else this.consent.delete(String(e.payload.providerId));
    }
    // PHASE-19: autorização única, dada no primeiro uso e guardada só na config PESSOAL (não no projeto)
    if (consentAllGranted()) {
      for (const [id, p] of Object.entries(engine.providers)) if (p.requiresConsent) this.consent.add(id);
      engine.mutate((s) => s.appendEvent({ eventType: 'ApprovalGranted', payload: { scope: 'provider-all', providerIds: [...this.consent], grantedBy: 'user (autorização única na config pessoal)', note: 'usa as sessões dos clientes oficiais; pode consumir cota/cobrança' } }));
    }
    this.leftover = loadQueue(engine.projectRoot);
    saveQueue(engine.projectRoot, []);
    this.queue = new ChatQueue((m) => this.turn(m));
    engine.addStopHook(() => this.stopTurn());
  }

  private events_(scope: string) {
    const out = [];
    for (let after = 0; ;) {
      const page = this.engine.store.eventsSince(after, 1000);
      if (!page.length) return out;
      after = page.at(-1)!.seq;
      out.push(...page.filter((e) => (e.eventType === 'ApprovalGranted' || e.eventType === 'ApprovalDenied') && e.payload.scope === scope));
    }
  }

  /** O comando de teste do CONFIG só roda sozinho se o usuário o autorizou NESTE computador (mesmo argv). */
  testApproved(argv: string[] | undefined): boolean {
    if (!argv) return false;
    const last = this.events_('chat-test-command').filter((e) => e.eventType === 'ApprovalGranted').at(-1);
    return JSON.stringify(last?.payload.argv) === JSON.stringify(argv);
  }

  /** Lista de modelos de uma IA (comando de lista da própria CLI, sem shell, só leitura). */
  async models(provider: string) {
    const { PROVIDER_CLI, listModels } = await import('./models.ts');
    const { findExecutable, runShort } = await import('@aer/provider-sdk');
    const cli = PROVIDER_CLI[provider];
    const list = await listModels(provider, async (cmd, args) => {
      const exe = findExecutable(cmd);
      if (!exe) return { exitCode: 127, stdout: '' };
      const r = await runShort(this.engine.platform, exe, args, { cwd: this.engine.projectRoot, timeoutMs: 30_000 });
      return { exitCode: r.exitCode, stdout: r.stdout };
    });
    return cli ? { ...list, installed: findExecutable(cli) !== undefined } : list;
  }

  /** Interrompe o turno da principal em curso (/parar, saída do ases) e espera ele terminar. */
  async stopTurn(): Promise<boolean> {
    const running = this.turnAbort !== undefined;
    this.turnAbort?.abort();
    await this.currentTurn?.catch(() => undefined);
    return running;
  }

  config(): ChatConfig & { sources: Record<keyof ChatConfig, string> } {
    return chatConfig(this.engine.projectRoot);
  }

  on(e: ChatEvents): void {
    this.events = e;
  }

  get pending(): number {
    return this.queue.pending;
  }

  /** Probe de todas as IAs (só --version e status de login, como o `ases doctor`; não é chamada cobrada). */
  async probeAll(refresh = false): Promise<Record<string, ProviderProbeResult>> {
    if (this.probes && !refresh) return this.probes;
    const entries = await Promise.all(Object.entries(this.engine.providers).map(async ([id, p]) => [id, await p.probe().catch((err: Error) => ({ providerId: id, availability: 'UNKNOWN', evidence: [err.message] }) as unknown as ProviderProbeResult)] as const));
    this.probes = Object.fromEntries(entries);
    return this.probes;
  }

  /** IAs que podem receber trabalho: prontas e (simuladas ou autorizadas nesta sessão). */
  async workers(): Promise<string[]> {
    const p = await this.probeAll();
    // 1.4.0: com uma IA real como principal, o simulador nunca recebe trabalho (ele não faz trabalho de verdade: num
    // plano real, a TAR-0002 de um teste foi parar nele e voltou com um arquivo SIMULATED). Simuladores só trabalham
    // quando a principal também é simulada (testes e demonstrações).
    const main = this.engine.store.currentConversation()?.main ?? this.config().main ?? 'simulator';
    const simulatedMain = main.split(':')[0]!.startsWith('simulator');
    return Object.keys(p).filter((id) => p[id]!.availability === 'READY' && (id.startsWith('simulator') ? simulatedMain : this.consent.has(id)));
  }

  /** Conversa atual; a primeira usa a principal do CONFIG, senão a primeira IA pronta (sempre mostrada ao usuário). */
  async conversation(): Promise<ConversationRow> {
    const c = this.engine.store.currentConversation();
    if (c) return c;
    const cfg = this.config();
    let main = cfg.main;
    if (!main) {
      const p = await this.probeAll();
      main = ORDER.find((id) => p[id]?.availability === 'READY') ?? 'simulator';
    }
    this.engine.mutate((s) => s.startConversation(main!, cfg.mode));
    return this.engine.store.currentConversation()!;
  }

  newConversation(): string {
    const c = this.engine.store.currentConversation();
    const cfg = this.config();
    return this.engine.mutate((s) => s.startConversation(c?.main ?? cfg.main ?? 'simulator', c?.mode ?? cfg.mode));
  }

  deps(): WorkerDeps {
    return { ...this.engine.workerDeps(), consented: new Set(this.consent) };
  }

  /** `save`: lembrada neste computador (banco local do projeto), não no CONFIG.json versionado. */
  grantConsent(id: string, save: boolean): void {
    this.consent.add(id);
    this.engine.mutate((s) => s.appendEvent({ eventType: 'ApprovalGranted', payload: { scope: 'provider-session', providerId: id, persist: save, grantedBy: 'user (/config consentir)', note: 'usa a sessão do cliente oficial; pode consumir cota/cobrança da conta' } }));
  }

  /** Autoriza (ou revoga) de uma vez todas as IAs instaladas, nesta e nas próximas sessões deste computador. */
  setConsentAll(on: boolean): void {
    setConsentAll(on);
    for (const [id, p] of Object.entries(this.engine.providers)) if (p.requiresConsent) (on ? this.consent.add(id) : this.consent.delete(id));
    this.engine.mutate((s) => s.appendEvent({ eventType: on ? 'ApprovalGranted' : 'ApprovalDenied', payload: { scope: 'provider-all', persist: true, by: 'user' } }));
  }

  revokeConsent(id: string): void {
    this.consent.delete(id);
    this.engine.mutate((s) => s.appendEvent({ eventType: 'ApprovalDenied', payload: { scope: 'provider-session', providerId: id, persist: true, deniedBy: 'user (/config revogar)' } }));
  }

  /** Mensagem de texto livre: entra na fila de turnos da principal. */
  send(message: string, images?: string[]): Promise<ChatTurnResult> {
    if (images?.length) this.imagesFor.set(message, images);
    this.queued.push(message);
    saveQueue(this.engine.projectRoot, this.queued);
    return this.queue.enqueue(message);
  }

  private async turn(message: string): Promise<ChatTurnResult> {
    // começou a ser respondida: sai da fila gravada (um ases fechado agora não a reenvia)
    const i = this.queued.indexOf(message);
    if (i >= 0) this.queued.splice(i, 1);
    saveQueue(this.engine.projectRoot, this.queued);
    const c = await this.conversation();
    const ac = new AbortController();
    this.turnAbort = ac;
    const p = (async () => runChatTurn(this.deps(), {
      conversationId: c.id, message, main: withModel(c.main, chosenModels()), ready: await this.workers(), signal: ac.signal, limits: this.config().limits,
      ...(this.imagesFor.has(message) ? { images: this.imagesFor.get(message)! } : {}),
      ...(this.events.onAgentEvent ? { onEvent: this.events.onAgentEvent } : {}),
    }))();
    this.currentTurn = p;
    this.imagesFor.delete(message);
    const t0 = Date.now();
    try {
      const r = await p;
      if (Date.now() - t0 > 30_000) notify('replyReady'); // PHASE-32: só respostas demoradas (texto fixo)
      return r;
    } finally {
      if (this.turnAbort === ac) this.turnAbort = undefined;
      this.currentTurn = undefined;
    }
  }

  async pendingPlan(): Promise<PlanRow | undefined> {
    return this.engine.store.pendingPlan((await this.conversation()).id);
  }

  /** Roda um plano já aprovado e, no fim, pede o resumo à principal (pela mesma fila). */
  async runPlan(planId: string): Promise<{ result: PlanResult; summary: ChatTurnResult }> {
    // cada IA trabalha numa worktree Git: sem Git na pasta, avisa antes de criar qualquer tarefa
    if (!(await repoRoot(this.engine.projectRoot).then(() => true, () => false))) {
      throw Object.assign(new Error('planos em paralelo precisam de Git nesta pasta (cada IA trabalha numa cópia). Rode `git init` e faça um primeiro commit, ou escolha uma pasta de projeto com Git. A conversa com a principal continua funcionando.'), { code: 'NOT_A_REPO' });
    }
    // PHASE-38: hook BeforePlan aprovado pode vetar o plano inteiro (fail-closed)
    const hp = await runHooks(this.engine.projectRoot, this.engine.store, 'BeforePlan', { plan_id: planId }, (fn) => this.engine.mutate(fn));
    if (!hp.allowed) throw Object.assign(new Error(hp.reason!), { code: 'HOOK_VETO' });
    const c = await this.conversation();
    const cfg = this.config();
    const ready = await this.workers();
    const result = await this.engine.exclusive((signal, controllers) => executePlan(this.deps(), {
      planId, ready,
      main: c.main, limits: cfg.limits, crossReview: cfg.crossReview, ...(cfg.testCommand ? { testCommand: cfg.testCommand } : {}), testsApproved: this.testApproved(cfg.testCommand),
      platform: this.engine.platform, signal, controllers, modelFor: (p: string) => withModel(p, chosenModels()), ...(this.events.onProgress ? { onProgress: this.events.onProgress } : {}),
      ...(cfg.budget ? { budget: cfg.budget } : {}), ...(cfg.accounts ? { accounts: cfg.accounts } : {}),
    }));
    notify('planDone');
    const summary = await this.send(summaryMessage(result));
    return { result, summary };
  }

  async undo(): Promise<string> {
    const c = await this.conversation();
    const rp = this.engine.store.lastRestorePoint(c.id);
    if (!rp) return 'nada para desfazer nesta conversa';
    const r = await restoreFromPoint(this.engine.projectRoot, rp.ref, rp.files);
    if ('refused' in r) return `não desfiz: você alterou ${r.refused.join(', ')} depois da principal; desfaça à mão ou salve antes`;
    this.engine.mutate((s) => s.markRestoreApplied(c.id, rp.n));
    return `desfeito: ${r.restored.join(', ')}`;
  }

  /** Tarefas da conversa (a fase `Conversa CNV-…`). */
  async tasks() {
    const c = await this.conversation();
    return c.phaseId ? this.engine.store.listTasks(c.phaseId) : [];
  }

  /** /aceitar: REVIEW → APPROVED → merge no branch atual. Checkout sujo ou conflito param com o motivo. */
  async accept(only?: string, files?: string[], riskReason?: string): Promise<string[]> {
    // APPROVED também: uma recusa anterior (checkout sujo, branch errado) deixa a tarefa aprovada e ela pode ser repetida
    const list = (await this.tasks()).filter((t) => (t.state === 'REVIEW' || t.state === 'APPROVED') && (!only || t.id === only));
    if (!list.length) return [only ? `${only} não está pronta (precisa estar em REVIEW)` : 'nenhuma tarefa pronta para aceitar'];
    const out: string[] = [];
    const root = this.engine.projectRoot;
    // PHASE-37 (EVR-028): revisão reprovada ou achado CRÍTICO bloqueia o aceite até uma decisão humana registrada
    const lastReview = (id: string) => this.engine.store.eventsSince(0, 1_000_000).filter((e) => e.taskId === id && e.eventType === 'TaskReviewRequested').at(-1)?.payload;
    const blocked = list.flatMap((t) => {
      const r = lastReview(t.id);
      return r && (r.verdict === 'REJECTED' || Number(r.critical) > 0) ? [{ t, r }] : [];
    });
    if (blocked.length && !riskReason) return blocked.map(({ t, r }) => `${t.id}: bloqueada pela revisão ${String(r.reviewId)} (${String(r.verdict)}${Number(r.critical) ? `, ${Number(r.critical)} achado(s) crítico(s)` : ''}; ${String(r.report)}). Corrija com /refazer, peça nova revisão ou aceite com /aceitar ${t.id} --assumo-risco <motivo>`);
    for (const { t, r } of blocked) this.engine.mutate((s) => s.appendEvent({ eventType: 'RiskAccepted', phaseId: t.phaseId, taskId: t.id, payload: { review: r.reviewId ?? null, verdict: r.verdict ?? null, critical: r.critical ?? 0, reason: riskReason!, by: 'user' } }));
    const target = await currentBranch(root);
    // PHASE-36 (EVR-024): aceite seletivo monta uma branch só com os arquivos escolhidos
    const branches: Record<string, string> = {};
    let rejected: string[] = [];
    if (files?.length && only) {
      try {
        const sel = await selectiveBranch(this.engine.store, root, only, files);
        branches[only] = sel.branch;
        rejected = sel.rejected;
      } catch (err) {
        return [`${only}: ${(err as Error).message}`];
      }
    }
    // PHASE-36 (EVR-022/023): gate de integração — o conjunto é integrado e testado numa worktree à parte ANTES do merge
    const cfg = this.config();
    const check = await simulateIntegration(this.engine.store, root, list.map((t) => t.id), { target, platform: this.engine.platform, ...(cfg.testCommand ? { testCommand: cfg.testCommand } : {}), testsApproved: this.testApproved(cfg.testCommand), branches });
    this.engine.mutate(() => undefined); // publica o evento da checagem
    if (!check.ok) return [`integração recusada: ${check.reason}`, 'nada foi integrado; o seu projeto não mudou.'];
    out.push(`integração conferida (${check.tests === 'PASS' ? 'testes do conjunto passaram' : check.reason}) · base ${check.base.slice(0, 12)} · diff ${check.diffSha256.slice(0, 12)}`);
    if ((await git(root, ['rev-parse', target])) !== check.base) return [...out, 'o projeto mudou durante a checagem; rode /aceitar de novo (nada foi integrado)'];
    // PHASE-38: hook BeforeMerge aprovado pode vetar o aceite (fail-closed)
    const hm = await runHooks(root, this.engine.store, 'BeforeMerge', { tasks: list.map((t) => t.id).join(','), base: check.base, branches: list.map((t) => branches[t.id] ?? this.engine.store.listAttempts(t.id).filter((x) => x.branch).at(-1)?.branch ?? '').filter(Boolean).join(',') }, (fn) => this.engine.mutate(fn));
    if (!hm.allowed) return [...out, `aceite vetado: ${hm.reason}`, 'nada foi integrado; o seu projeto não mudou.'];
    for (const t of list) {
      try {
        if (t.state === 'REVIEW') this.engine.mutate((s) => s.transitionTask(t.id, 'APPROVED', s.getTask(t.id)!.version, 'aceita pelo usuário (/aceitar)'));
        const r = await mergeTask(this.engine.store, root, t.id, { ownerId: `ases:${process.pid}`, target, ...(branches[t.id] ? { branch: branches[t.id] } : {}) });
        if (branches[t.id]) this.engine.mutate((s) => s.appendEvent({ eventType: 'TaskPartiallyAccepted', phaseId: t.phaseId, taskId: t.id, payload: { accepted: files ?? [], rejected } }));
        this.engine.mutate(() => undefined); // publica os eventos do merge
        out.push(r.status === 'CONFLICT' ? `${t.id}: conflito em ${r.files.join(', ')}; resolva e rode /aceitar ${Number(t.id.slice(4))} de novo`
          : r.status === 'COMPLETED' ? `${t.id}: integrada e concluída (${r.commit.slice(0, 12)})`
            : `${t.id}: integrada (${r.commit.slice(0, 12)}); falta evidência para concluir: rode os testes ou /evidence add`);
      } catch (err) {
        const e = err as Error & { code?: string };
        out.push(e.code === 'DIRTY_TREE' ? `${t.id}: há mudanças não salvas no projeto (inclusive edições da principal); faça commit ou /desfazer antes`
          : `${t.id}: ${e.code ? `${e.code} ` : ''}${e.message}`);
      }
    }
    if (rejected.length) out.push(`não aceitos (continuam só na branch da tarefa): ${rejected.join(', ')}`);
    return out;
  }
}
