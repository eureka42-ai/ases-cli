// PHASE-43 (EVR-044, AER-REQ-294, ADR-0025): a extensão só LÊ. Ela não fala IPC nem toca em token: roda o próprio
// `ases-tar` (que conecta com o token de monitor, recusado pelo engine para qualquer método que altera estado).
// Snapshot por `ases-tar --json`; eventos ao vivo por `ases-tar --follow --format jsonl --from-seq N`.
import { execFile, spawn, type ChildProcess } from 'node:child_process';

export interface Phase { id: string; title: string; state: string }
export interface Task { id: string; phaseId: string; title: string; state: string; provider: string | null; reqs: string[]; dependsOn: string[] }
export interface Snapshot { snapshotSeq: number; phases: Phase[]; tasks: Task[] }
export interface AesEvent { seq: number; eventType: string; taskId?: string | null; phaseId?: string | null; occurredAt?: string; payload?: Record<string, unknown> }
export type Link = 'LIVE' | 'RECONNECTING' | 'OFFLINE' | 'NO_PROJECT' | 'NOT_INSTALLED';

export interface FeedHandlers {
  onSnapshot(s: Snapshot): void;
  onEvent(e: AesEvent): void;
  onLink(l: Link, detail: string): void;
}

/** Progresso por estados verificáveis (contagem), nunca percentual. */
export function stateCounts(tasks: readonly { state: string }[]): [string, number][] {
  const n = new Map<string, number>();
  for (const t of tasks) n.set(t.state, (n.get(t.state) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
}

/** Tarefas agrupadas por fase, na ordem do snapshot; tarefa de fase desconhecida não some (vai para "?"). */
export function tree(s: Snapshot): { phase: Phase; tasks: Task[] }[] {
  const by = new Map<string, Task[]>();
  for (const t of s.tasks) by.set(t.phaseId, [...(by.get(t.phaseId) ?? []), t]);
  const out = s.phases.map((phase) => ({ phase, tasks: by.get(phase.id) ?? [] }));
  const orphans = s.tasks.filter((t) => !s.phases.some((p) => p.id === t.phaseId));
  return orphans.length ? [...out, { phase: { id: '?', title: '?', state: '?' }, tasks: orphans }] : out;
}

/** Classifica a falha do `ases-tar --json` sem inventar estado. */
export function classify(stderr: string, code: string | number | null | undefined): Link {
  // no Windows o cmd.exe responde "não é reconhecido" em vez de ENOENT
  if (code === 'ENOENT' || /is not recognized|não é reconhecido|no se reconoce/i.test(stderr)) return 'NOT_INSTALLED';
  if (/Nenhum projeto|No project/i.test(stderr)) return 'NO_PROJECT';
  return 'OFFLINE';
}

export class Feed {
  private follow: ChildProcess | undefined;
  private stopped = false;
  private timer: NodeJS.Timeout | undefined;
  private lastSeq = 0;

  constructor(private readonly o: { bin: string; cwd: string; env?: NodeJS.ProcessEnv; h: FeedHandlers; retryMs?: number; prefixArgs?: string[] }) {}

  /** No Windows o `ases-tar` do npm é um .cmd, que só roda via cmd.exe; os argumentos são fixos (nada vem do projeto). */
  private cmd(args: string[]): [string, string[]] {
    const all = [...(this.o.prefixArgs ?? []), ...args];
    if (process.platform === 'win32' && !/\.(exe|com)$/i.test(this.o.bin) && !this.o.prefixArgs) return ['cmd.exe', ['/d', '/s', '/c', `"${this.o.bin}" ${all.join(' ')}`]];
    return [this.o.bin, all];
  }

  /** Um snapshot avulso (também usado pelo botão Atualizar). */
  snapshot(): Promise<Snapshot> {
    return new Promise((resolve, reject) => {
      const [file, args] = this.cmd(['--json']);
      execFile(file, args, { cwd: this.o.cwd, env: this.o.env ?? process.env, timeout: 15_000, maxBuffer: 32 * 1024 * 1024, windowsHide: true, windowsVerbatimArguments: file === 'cmd.exe' }, (err, stdout, stderr) => {
        if (err) return reject(Object.assign(new Error(String(stderr).trim() || err.message), { link: classify(String(stderr), (err as NodeJS.ErrnoException).code) }));
        try {
          resolve(JSON.parse(stdout) as Snapshot);
        } catch {
          reject(Object.assign(new Error('resposta inválida do ases-tar'), { link: 'OFFLINE' as Link }));
        }
      });
    });
  }

  async start(): Promise<void> {
    this.stopped = false;
    try {
      const s = await this.snapshot();
      if (this.stopped) return;
      this.lastSeq = s.snapshotSeq;
      this.o.h.onSnapshot(s);
    } catch (e) {
      const err = e as Error & { link?: Link };
      this.o.h.onLink(err.link ?? 'OFFLINE', err.message);
      return this.retry();
    }
    const [file, args] = this.cmd(['--follow', '--format', 'jsonl', '--from-seq', String(this.lastSeq)]);
    const p = spawn(file, args, { cwd: this.o.cwd, env: this.o.env ?? process.env, windowsHide: true, windowsVerbatimArguments: file === 'cmd.exe' });
    this.follow = p;
    let buf = '';
    p.stdout.setEncoding('utf8').on('data', (d: string) => {
      buf += d;
      let i: number;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i);
        buf = buf.slice(i + 1);
        if (!line.trim()) continue;
        try {
          const e = JSON.parse(line) as AesEvent;
          if (e.seq > this.lastSeq) {
            this.lastSeq = e.seq;
            this.o.h.onEvent(e);
          }
        } catch {
          // linha que não é JSON: ignora (o stdout do modo jsonl só tem eventos)
        }
      }
    });
    p.stderr.setEncoding('utf8').on('data', (d: string) => {
      for (const m of d.matchAll(/status: (LIVE|RECONNECTING|OFFLINE)(?: (.*))?/g)) this.o.h.onLink(m[1] as Link, (m[2] ?? '').trim());
    });
    p.on('error', (err: NodeJS.ErrnoException) => this.o.h.onLink(err.code === 'ENOENT' ? 'NOT_INSTALLED' : 'OFFLINE', err.message));
    p.on('exit', () => {
      if (this.follow === p) this.follow = undefined;
      if (!this.stopped) this.retry();
    });
  }

  private retry(): void {
    if (this.stopped) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(() => void this.start(), this.o.retryMs ?? 5000);
  }

  stop(): void {
    this.stopped = true;
    clearTimeout(this.timer);
    this.follow?.kill();
    this.follow = undefined;
  }
}
