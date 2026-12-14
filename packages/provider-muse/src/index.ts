import os from 'node:os';
import {
  PROVIDER_CONTRACT_VERSION, findExecutable, redactText, runAgentProcess, runShort, scopedEnv, versionInRange,
  type AgentProvider, type AgentRunRequest, type AgentStreamEvent, type Capability, type ProcessPlatform, type ProviderAvailability,
  type ProviderCapabilityInfo, type ProviderProbeResult,
} from '@aer/provider-sdk';

/**
 * Adapter do Muse Code da Meta (`muse exec --json`), PHASE-29. O Muse não fala ACP: o modo de scripts é o `exec`, que
 * "roda um prompt até o fim" e sai com 0 quando o turno termina (dev.meta.ai/docs/muse-code, 13/12/2026).
 * O formato dos eventos JSONL não está na documentação: o mapeamento abaixo aceita os formatos mais prováveis e ignora o
 * resto. Contrato UNVERIFIED até um smoke real com login.
 *
 * Segurança: o sandbox do próprio Muse fica ligado (Seatbelt/bubblewrap); `--disable-approval` só tira a pergunta ao
 * humano, que não existe no modo headless. Nunca `--yolo` nem `--disable-sandbox`. Rede do sandbox: `restricted`.
 */
export const MUSE_VERIFIED_VERSIONS: readonly string[] = [];
// shortcut: faixa larga porque nenhuma versão foi testada; estreitar para a versão exata quando houver fixture real
export const MUSE_SUPPORTED = { min: '0.1.0', maxExclusive: '3.0.0' } as const;

export interface MuseOptions {
  executable?: string;
  /** argumentos antes dos do CLI (testes: `executable` = node, `prefixArgs` = [falso binário]) */
  prefixArgs?: readonly string[];
  env?: Readonly<Record<string, string | undefined>>;
  probeTimeoutMs?: number;
  graceMs?: number;
}

/** O prompt vai por arquivo (`--prompt-file`), sem limite de tamanho da linha de comando. */
export function museArgs(req: Pick<AgentRunRequest, 'modelPreference' | 'instructionsFile'>): string[] {
  const args = ['exec', '--json', '--disable-approval', '--sandbox-network', 'restricted', '--prompt-file', req.instructionsFile];
  if (req.modelPreference) args.push('--model', req.modelPreference);
  return args;
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json | undefined => (typeof v === 'object' && v !== null && !Array.isArray(v) ? (v as Json) : undefined);
const str = (v: unknown) => (typeof v === 'string' ? v : undefined);
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : undefined);

export function classifyMuseError(text: string): string {
  if (/rate.?limit|usage limit|too many requests|\b429\b|quota/i.test(text)) return 'RATE_LIMITED';
  if (/expired/i.test(text) && /(token|session|login|auth|key)/i.test(text)) return 'AUTH_EXPIRED';
  if (/not (signed|logged) in|sign in|\/login|unauthori[sz]ed|\b401\b|api key|META_API_KEY/i.test(text)) return 'NOT_AUTHENTICATED';
  return 'TASK_FAILED';
}

const relativeTo = (cwd: string, file: string) => {
  const n = (p: string) => p.replaceAll('\\', '/');
  const base = n(cwd).replace(/\/$/, '');
  return n(file).startsWith(`${base}/`) ? n(file).slice(base.length + 1) : file;
};

/** Texto de uma mensagem do agente, em qualquer dos formatos aceitos (text, content string ou blocos de texto). */
function messageText(e: Json): string {
  if (str(e.text)) return str(e.text)!;
  if (str(e.content)) return str(e.content)!;
  const blocks = Array.isArray(e.content) ? e.content : (obj(e.message)?.content as unknown[] | undefined) ?? [];
  return blocks.map((c) => (obj(c)?.type === 'text' ? str(obj(c)?.text) ?? '' : '')).join('');
}

/** Uma linha JSONL do `muse exec --json` → eventos do AER. Só caminhos vão para o log, nunca conteúdo nem comandos. */
export function mapMuseEvent(value: unknown, cwd: string): AgentStreamEvent[] {
  const v = obj(value);
  if (!v) return [];
  const type = str(v.type) ?? '';
  // formato com itens (item.started/item.completed), como o de outros CLIs com `exec --json`
  const item = obj(v.item);
  if (item && type.startsWith('item.')) return mapMuseEvent({ ...item, type: str(item.type), done: type === 'item.completed' }, cwd);
  switch (type) {
    case 'message':
    case 'assistant':
    case 'assistant_message':
    case 'agent_message': {
      if (v.done === false) return [];
      const text = messageText(v);
      return text ? [{ type: 'message', text: redactText(text, 8000).text, visibleToUser: true }] : [];
    }
    case 'file_change':
    case 'file_edit':
    case 'patch': {
      if (v.done === false) return [];
      const list = Array.isArray(v.changes) ? v.changes : [v];
      return list.flatMap((c): AgentStreamEvent[] => {
        const ch = obj(c);
        const p = str(ch?.path) ?? str(ch?.file);
        if (!p) return [];
        const k = str(ch?.kind) ?? str(ch?.action);
        return [{ type: 'file_change', relativePath: relativeTo(cwd, p), kind: k === 'add' || k === 'create' ? 'create' : k === 'delete' ? 'delete' : 'modify' }];
      });
    }
    case 'usage':
    case 'turn.completed':
    case 'result': {
      const u = obj(v.usage) ?? v;
      return ([['TOKENS_INPUT', 'input_tokens'], ['TOKENS_OUTPUT', 'output_tokens']] as const).flatMap(([metric, key]): AgentStreamEvent[] => {
        const n = num(u[key]);
        return n === undefined ? [] : [{ type: 'usage', metric, value: n, unit: 'tokens', source: `muse exec ${type}` }];
      });
    }
    case 'error':
    case 'turn.failed': {
      const msg = str(v.message) ?? str(obj(v.error)?.message) ?? 'erro do muse';
      return [{ type: 'error', code: classifyMuseError(msg), userMessage: redactText(msg, 1000).text }];
    }
    default:
      return []; // raciocínio, ferramentas e eventos ainda não documentados
  }
}

/** Código de saída do `muse exec`: 0 = turno concluído; qualquer outro = falha, com o motivo tirado do stderr. */
export function museFinish(exitCode: number | null, stderrTail: string): AgentStreamEvent[] {
  if (exitCode === 0) return [];
  const why = redactText(stderrTail.trim().split('\n').filter(Boolean).slice(-3).join(' '), 400).text;
  const code = exitCode === 2 ? 'USAGE_ERROR' : classifyMuseError(stderrTail);
  return [{ type: 'error', code, userMessage: `muse terminou sem concluir (código ${exitCode ?? '?'})${why ? `: ${why}` : ''}` }];
}

export class MuseProvider implements AgentProvider {
  readonly id = 'muse' as const;
  readonly contractVersion = PROVIDER_CONTRACT_VERSION;
  readonly requiresConsent = true;
  private readonly running = new Map<string, number>();
  private readonly platform: ProcessPlatform;
  private readonly o: MuseOptions;

  constructor(platform: ProcessPlatform, o: MuseOptions = {}) {
    this.platform = platform;
    this.o = o;
  }

  private env() {
    return scopedEnv('muse', this.o.env ?? process.env);
  }

  async probe(): Promise<ProviderProbeResult> {
    const checkedAt = new Date().toISOString();
    const exe = this.o.executable ?? findExecutable('muse', this.o.env ?? process.env);
    const doc: Record<Capability, ProviderCapabilityInfo['status']> = {
      headless: 'SUPPORTED', structured_stream: 'CONDITIONAL', file_edit: 'SUPPORTED', interrupt: 'SUPPORTED', usage_tokens: 'UNKNOWN',
      session_resume: 'NOT_SUPPORTED', tool_approvals: 'NOT_SUPPORTED', mcp: 'NOT_SUPPORTED', native_plugins: 'UNKNOWN', skills: 'UNKNOWN',
      subscription_quota: 'UNKNOWN', parallel_sessions: 'CONDITIONAL',
    };
    const caps = (ok: boolean): ProviderCapabilityInfo[] => (Object.keys(doc) as Capability[]).map((id) => ({ id, checkedAt, source: 'OFFICIAL_DOC' as const, status: ok ? doc[id] : 'UNKNOWN' }));
    const base = { providerId: this.id, contractVersion: this.contractVersion, simulated: false, contractStatus: 'UNVERIFIED' as const };
    const fail = (availability: ProviderAvailability, evidence: string[], extra: Partial<ProviderProbeResult> = {}): ProviderProbeResult => ({ ...base, ...extra, availability, capabilities: caps(false), evidence });
    if (!exe) return fail('NOT_INSTALLED', ['muse not found in PATH']);
    const v = await runShort(this.platform, exe, [...(this.o.prefixArgs ?? []), '--version'], { cwd: os.homedir(), env: this.env(), timeoutMs: this.o.probeTimeoutMs ?? 15_000 });
    const version = /(\d+\.\d+\.\d+)/.exec(`${v.stdout}\n${v.stderr}`)?.[1];
    if (v.exitCode !== 0 || !version) return fail('UNKNOWN', [`--version ${v.timedOut ? 'TIMEOUT' : `exit ${v.exitCode}`}`], { executable: exe });
    if (!versionInRange(version, MUSE_SUPPORTED.min, MUSE_SUPPORTED.maxExclusive)) return fail('UNSUPPORTED_VERSION', [`version ${version} outside [${MUSE_SUPPORTED.min}, ${MUSE_SUPPORTED.maxExclusive})`], { executable: exe, version });
    const contractStatus = MUSE_VERIFIED_VERSIONS.includes(version) ? 'VERIFIED' as const : 'UNVERIFIED' as const;
    // não há comando documentado de status de login: a falta de login aparece na execução (NOT_AUTHENTICATED)
    return { ...base, contractStatus, executable: exe, version, availability: 'READY', capabilities: caps(true), evidence: [`--version -> ${version}`, 'auth: checked at muse exec (run `muse` and sign in, or set META_API_KEY, yourself; the AER never logs in for you)'] };
  }

  async *start(req: AgentRunRequest): AsyncGenerator<AgentStreamEvent> {
    const probe = await this.probe();
    if (probe.availability !== 'READY' || !probe.executable) {
      yield { type: 'error', code: probe.availability, userMessage: `muse ${probe.availability}: ${probe.evidence.join('; ')}` };
      yield { type: 'exit', exitCode: null, signal: null, cancelled: false, reconciled: true };
      return;
    }
    try {
      yield* runAgentProcess(this.platform, {
        command: probe.executable, args: [...(this.o.prefixArgs ?? []), ...museArgs(req)], cwd: req.workingDirectory, env: this.env(),
        timeoutMs: req.timeoutMs, signal: req.signal, ...(this.o.graceMs === undefined ? {} : { graceMs: this.o.graceMs }),
        map: (v) => mapMuseEvent(v, req.workingDirectory),
        onSpawn: (pid) => this.running.set(req.attemptId, pid),
        finish: ({ exitCode, stderrTail }) => museFinish(exitCode, stderrTail),
      });
    } finally {
      this.running.delete(req.attemptId);
    }
  }

  async cancel(attemptId: string): Promise<void> {
    const pid = this.running.get(attemptId);
    if (pid !== undefined) await this.platform.terminateProcessTree(pid, this.o.graceMs === undefined ? {} : { graceMs: this.o.graceMs });
  }
}
