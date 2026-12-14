import { afterAll, describe, expect, it } from 'vitest';
import { Feed, stateCounts, tree } from '../../extensions/vscode/src/feed.ts';
import { BIN, isolatedConfigEnv, requireBuild, runSync, start, tempProject } from './helpers.mjs';

// PHASE-43 (EVR-044): a extensão do VS Code só lê, pelo ases-tar real, de um engine real em outro processo
requireBuild();
const p = tempProject('e2e vscode');
const procs = [];
afterAll(async () => {
  await Promise.all(procs.map((x) => (x.child.exitCode === null ? (x.child.kill('SIGKILL'), x.exited) : undefined)));
  p.cleanup();
});
const env = { ...process.env, ...isolatedConfigEnv, AER_LANG: 'pt' };
const until = async (cond, ms = 20_000) => {
  const t0 = Date.now();
  while (!cond()) {
    if (Date.now() - t0 > ms) throw new Error('tempo esgotado');
    await new Promise((r) => setTimeout(r, 50));
  }
};

describe('VS Code panel feed (EVR-044)', () => {
  it('engine off → OFFLINE; engine on → snapshot, then live events; never writes', async () => {
    expect(runSync(BIN.ases, ['init', '--name', 'vscode'], p.dir).status).toBe(0);
    const got = { snaps: [], events: [], links: [] };
    const h = { onSnapshot: (s) => got.snaps.push(s), onEvent: (e) => got.events.push(e), onLink: (l, d) => got.links.push([l, d]) };
    const off = new Feed({ bin: process.execPath, prefixArgs: [BIN.tar], cwd: p.dir, env, h, retryMs: 60_000 });
    await off.start();
    off.stop();
    expect(got.links[0][0]).toBe('OFFLINE');
    expect(got.snaps).toEqual([]);

    const ases = start(BIN.ases, [], p.dir);
    procs.push(ases);
    await ases.waitFor('stdout', 'engine ready');
    ases.send('/phase new Painel');
    ases.send('/task new PHASE-01 Primeira');
    await ases.waitFor('stdout', 'criada TAR-0001');
    const feed = new Feed({ bin: process.execPath, prefixArgs: [BIN.tar], cwd: p.dir, env, h, retryMs: 500 });
    await feed.start();
    await until(() => got.snaps.length === 1);
    expect(tree(got.snaps[0]).map((g) => [g.phase.id, g.tasks.map((t) => [t.id, t.state])])).toEqual([['PHASE-01', [['TAR-0001', 'PLANNED']]]]);
    const seq0 = got.snaps[0].snapshotSeq;
    ases.send('/task move TAR-0001 READY pelo teste');
    await until(() => got.events.some((e) => e.eventType === 'TaskUpdated'));
    expect(got.events.every((e) => e.seq > seq0)).toBe(true); // sem repetir o que já veio no snapshot
    expect(stateCounts((await feed.snapshot()).tasks)).toEqual([['READY', 1]]);
    feed.stop();
    ases.send('/exit');
    await ases.exited;
  }, 60_000);

  it('missing ases-tar is reported as NOT_INSTALLED instead of an empty panel', async () => {
    const links = [];
    const f = new Feed({ bin: 'ases-tar-que-nao-existe', cwd: p.dir, h: { onSnapshot() {}, onEvent() {}, onLink: (l) => links.push(l) }, retryMs: 60_000 });
    await f.start();
    f.stop();
    expect(links).toEqual(['NOT_INSTALLED']);
  });
});
