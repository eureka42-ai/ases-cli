import { execFileSync } from 'node:child_process';
import { existsSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProjectStore } from '@aer/persistence';
import { createBaseAdapter, detectPlatform } from '@aer/platform-core';
import { selectiveBranch, simulateIntegration } from '../src/merge.ts';
import { tempRepo } from '../../git-bridge/test/helpers.ts';

// PHASE-36 (EVO-05): integração simulada numa worktree à parte, gate antes do merge e aceite seletivo (git real)
const adapter = createBaseAdapter(detectPlatform(), 'test');
const g = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();
const store = () => ProjectStore.open(':memory:', { id: 'prj_integration01', name: 'int' });

/** branch a partir de main com os arquivos dados (cada chamada = uma "tarefa verde isolada") */
function branch(root: string, name: string, files: Record<string, string>) {
  g(root, 'checkout', '-q', '-b', name, 'main');
  for (const [f, c] of Object.entries(files)) writeFileSync(path.join(root, f), c);
  g(root, 'add', '-A');
  g(root, 'commit', '-q', '-m', name);
  g(root, 'checkout', '-q', 'main');
}

describe('integration simulation (EVR-022/023)', () => {
  it('two tasks green alone but broken together: the gate refuses and main is untouched; the worktree is removed', async () => {
    const root = await tempRepo();
    g(root, 'branch', '-M', 'main');
    branch(root, 'ta', { 'a.txt': 'a\n' });
    branch(root, 'tb', { 'b.txt': 'b\n' });
    const head = g(root, 'rev-parse', 'HEAD');
    // "teste do conjunto": falha se os dois arquivos existirem juntos
    const test = [process.execPath, '-e', "process.exit(require('fs').existsSync('a.txt') && require('fs').existsSync('b.txt') ? 1 : 0)"];
    const s = store();
    const alone = await simulateIntegration(s, root, ['TAR-0001'], { target: 'main', platform: adapter, testCommand: test, testsApproved: true, branches: { 'TAR-0001': 'ta' } });
    expect(alone).toMatchObject({ ok: true, tests: 'PASS', merged: ['TAR-0001'] });
    const both = await simulateIntegration(s, root, ['TAR-0001', 'TAR-0002'], { target: 'main', platform: adapter, testCommand: test, testsApproved: true, branches: { 'TAR-0001': 'ta', 'TAR-0002': 'tb' } });
    expect(both).toMatchObject({ ok: false, tests: 'FAIL', merged: ['TAR-0001', 'TAR-0002'] });
    expect(both.reason).toMatch(/testes do conjunto falharam/);
    expect(g(root, 'rev-parse', 'HEAD')).toBe(head); // o checkout do usuário não mudou
    expect(existsSync(path.join(root, 'a.txt'))).toBe(false);
    expect(g(root, 'worktree', 'list')).not.toContain('INT-'); // a worktree do AER foi removida
    const ev = s.eventsSince(0, 100).filter((e) => e.eventType === 'IntegrationChecked');
    expect(ev.map((e) => e.payload.ok)).toEqual([true, false]);
    expect(String(ev[1]!.payload.diffSha256)).toMatch(/^[0-9a-f]{64}$/);
    expect(ev[1]!.payload.base).toBe(head);
  });

  it('a conflict between tasks is reported with the files; nothing is integrated; no test is run', async () => {
    const root = await tempRepo();
    g(root, 'branch', '-M', 'main');
    branch(root, 'x1', { 'README.md': 'versão um\n' });
    branch(root, 'x2', { 'README.md': 'versão dois\n' });
    const r = await simulateIntegration(store(), root, ['TAR-0001', 'TAR-0002'], { target: 'main', platform: adapter, testCommand: [process.execPath, '-e', '0'], testsApproved: true, branches: { 'TAR-0001': 'x1', 'TAR-0002': 'x2' } });
    expect(r).toMatchObject({ ok: false, tests: 'NONE', conflict: { taskId: 'TAR-0002', files: ['README.md'] } });
    expect(g(root, 'status', '--porcelain')).toBe('');
  });

  it('no authorized test: conflict-free integration passes but says so (never a fake PASS)', async () => {
    const root = await tempRepo();
    g(root, 'branch', '-M', 'main');
    branch(root, 'y1', { 'y.txt': 'y\n' });
    const r = await simulateIntegration(store(), root, ['TAR-0001'], { target: 'main', platform: adapter, branches: { 'TAR-0001': 'y1' } });
    expect(r).toMatchObject({ ok: true, tests: 'NONE' });
    expect(r.reason).toMatch(/sem teste autorizado/);
  });
});

describe('selective accept (EVR-024)', () => {
  it('builds a branch with only the chosen files of the last attempt; files outside the task are refused', async () => {
    const root = await tempRepo();
    g(root, 'branch', '-M', 'main');
    const s = store();
    const ph = s.createPhase('F');
    const id = s.createTask({ phaseId: ph, title: 'T' });
    branch(root, 'ases/TAR-0001/ATT-0001', { 'keep.txt': 'fica\n', 'drop.txt': 'sai\n' });
    const base = g(root, 'rev-parse', 'main');
    s.transitionTask(id, 'READY', s.getTask(id)!.version, 't');
    const lease = s.reserveTask(id, { ownerId: 'test', ttlMs: 60_000, explanation: 'teste' });
    s.startAttempt(id, lease.fencingToken, { providerId: 'simulator', branch: 'ases/TAR-0001/ATT-0001', baseCommit: base });
    const sel = await selectiveBranch(s, root, id, ['keep.txt']);
    expect(sel.rejected).toEqual(['drop.txt']);
    expect(g(root, 'diff', '--name-only', `${base}..${sel.branch}`)).toBe('keep.txt');
    expect(g(root, 'show', `${sel.branch}:keep.txt`)).toBe('fica');
    await expect(selectiveBranch(s, root, id, ['nao-existe.txt'])).rejects.toThrow(/fora da tarefa/);
  });
});
