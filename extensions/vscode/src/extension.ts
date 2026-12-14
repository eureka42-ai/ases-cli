// PHASE-43 (EVR-044, ADR-0025): painel do ASES no VS Code. Árvore nativa (sem webview, sem painel web), só leitura via
// `ases-tar`; a única ação de controle é abrir o `ases` num terminal, por clique do usuário (cliente autorizado separado).
import * as vscode from 'vscode';
import { Feed, stateCounts, tree, type AesEvent, type Link, type Phase, type Snapshot, type Task } from './feed';

const ICON: Record<string, string> = {
  COMPLETED: 'pass', APPROVED: 'check', MERGING: 'git-merge', REVIEW: 'eye', VERIFYING: 'beaker', RUNNING: 'sync~spin', RESERVED: 'loading~spin',
  READY: 'circle-outline', PLANNED: 'circle-large-outline', BLOCKED: 'error', FAILED: 'error', CANCEL_REQUESTED: 'circle-slash', CANCELLED: 'circle-slash',
};

type Node = { kind: 'phase'; phase: Phase; tasks: Task[] } | { kind: 'task'; task: Task };

class TasksProvider implements vscode.TreeDataProvider<Node> {
  snap: Snapshot | undefined;
  private readonly changed = new vscode.EventEmitter<Node | undefined>();
  readonly onDidChangeTreeData = this.changed.event;

  set(s: Snapshot | undefined): void {
    this.snap = s;
    this.changed.fire(undefined);
  }

  getChildren(n?: Node): Node[] {
    if (!this.snap) return [];
    if (!n) return tree(this.snap).map((g) => ({ kind: 'phase', phase: g.phase, tasks: g.tasks }));
    return n.kind === 'phase' ? n.tasks.map((task) => ({ kind: 'task', task })) : [];
  }

  getTreeItem(n: Node): vscode.TreeItem {
    if (n.kind === 'phase') {
      const done = n.tasks.filter((t) => t.state === 'COMPLETED').length;
      const it = new vscode.TreeItem(`${n.phase.id} ${n.phase.title}`, n.phase.state === 'COMPLETED' ? vscode.TreeItemCollapsibleState.Collapsed : vscode.TreeItemCollapsibleState.Expanded);
      it.description = vscode.l10n.t('{0} · {1} of {2} tasks completed', n.phase.state, done, n.tasks.length);
      it.iconPath = new vscode.ThemeIcon(ICON[n.phase.state] ?? 'folder');
      return it;
    }
    const t = n.task;
    const it = new vscode.TreeItem(`${t.id} ${t.title}`, vscode.TreeItemCollapsibleState.None);
    it.description = [t.state, t.provider?.split(':')[0]].filter(Boolean).join(' · ');
    it.iconPath = new vscode.ThemeIcon(ICON[t.state] ?? 'circle-outline');
    it.tooltip = new vscode.MarkdownString(
      [`**${t.id}** ${t.title}`, `${vscode.l10n.t('State')}: ${t.state}`, `${vscode.l10n.t('AI')}: ${t.provider ?? '—'}`, `${vscode.l10n.t('Requirements')}: ${t.reqs.join(', ') || '—'}`, `${vscode.l10n.t('Depends on')}: ${t.dependsOn.join(', ') || '—'}`].join('  \n'),
    );
    return it;
  }
}

function eventLine(e: AesEvent): string {
  const p = e.payload ?? {};
  const change = typeof p.from === 'string' && typeof p.to === 'string' ? ` ${p.from} → ${p.to}` : '';
  return `#${e.seq} ${e.occurredAt?.slice(11, 19) ?? ''} ${e.eventType} ${e.taskId ?? e.phaseId ?? ''}${change}`;
}

export function activate(ctx: vscode.ExtensionContext): void {
  const folder = vscode.workspace.workspaceFolders?.[0];
  const provider = new TasksProvider();
  const view = vscode.window.createTreeView('asesTasks', { treeDataProvider: provider, showCollapseAll: true });
  const status = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Left, 50);
  status.command = 'ases.focus';
  const out = vscode.window.createOutputChannel('ASES');
  const cfg = () => vscode.workspace.getConfiguration('ases');
  let link: Link = 'OFFLINE';
  let debounce: NodeJS.Timeout | undefined;

  const render = () => {
    const s = provider.snap;
    if (link === 'NOT_INSTALLED') {
      view.message = vscode.l10n.t('ases-tar not found. Install ASES: npm install -g @eureka42-ai/aer');
      status.text = '$(warning) ASES';
    } else if (link === 'NO_PROJECT') {
      view.message = vscode.l10n.t('This folder is not an ASES project yet. Open the chat to start one.');
      status.text = '$(circle-slash) ASES';
    } else if (!s || link === 'OFFLINE') {
      view.message = vscode.l10n.t('ASES is not running in this project. Open the chat to start it; the panel connects by itself.');
      status.text = '$(debug-disconnect) ASES';
    } else {
      view.message = link === 'RECONNECTING' ? vscode.l10n.t('Reconnecting…') : '';
      status.text = `$(pulse) ASES ${stateCounts(s.tasks).slice(0, 3).map(([k, v]) => `${k} ${v}`).join(' · ') || vscode.l10n.t('no tasks')}`;
    }
    status.tooltip = vscode.l10n.t('ASES monitor (read only). Click to open the panel.');
    status.show();
  };

  const feed = folder
    ? new Feed({
        bin: cfg().get<string>('tarPath') || 'ases-tar',
        cwd: folder.uri.fsPath,
        h: {
          onSnapshot: (s) => {
            link = 'LIVE';
            provider.set(s);
            render();
          },
          onEvent: (e) => {
            out.appendLine(eventLine(e));
            // a árvore é relida do engine (fonte única) em vez de projetada aqui
            clearTimeout(debounce);
            debounce = setTimeout(() => void feed?.snapshot().then((s) => provider.set(s)).then(render, () => undefined), 400);
          },
          onLink: (l) => {
            link = l;
            if (l !== 'LIVE' && l !== 'RECONNECTING') provider.set(undefined);
            render();
          },
        },
      })
    : undefined;

  const terminal = (name: string, cmd: string) => {
    const t = vscode.window.createTerminal({ name, ...(folder ? { cwd: folder.uri } : {}) });
    t.show();
    t.sendText(cmd);
  };

  ctx.subscriptions.push(
    view, status, out,
    vscode.commands.registerCommand('ases.refresh', async () => {
      if (!feed) return;
      feed.stop();
      await feed.start();
    }),
    vscode.commands.registerCommand('ases.openChat', () => terminal('ases', cfg().get<string>('asesPath') || 'ases')),
    vscode.commands.registerCommand('ases.openMonitor', () => terminal('ases-tar', cfg().get<string>('tarPath') || 'ases-tar')),
    vscode.commands.registerCommand('ases.showEvents', () => out.show(true)),
    vscode.commands.registerCommand('ases.focus', () => vscode.commands.executeCommand('asesTasks.focus')),
    // só para o teste de fumaça: o que a árvore mostra agora (sem efeito colateral)
    vscode.commands.registerCommand('ases._state', () => ({ link, tasks: provider.snap?.tasks.length ?? 0, phases: provider.getChildren().map((n) => (n.kind === 'phase' ? n.phase.id : '')), status: status.text })),
    { dispose: () => feed?.stop() },
  );
  render();
  if (!folder) {
    view.message = vscode.l10n.t('Open a folder to see its ASES tasks.');
    return;
  }
  void feed?.start();
}

export function deactivate(): void {}
