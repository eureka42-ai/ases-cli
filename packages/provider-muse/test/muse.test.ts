import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createBaseAdapter, detectPlatform } from '@aer/platform-core';
import type { AgentStreamEvent } from '@aer/provider-sdk';
import { MuseProvider, mapMuseEvent, museArgs, museFinish } from '../src/index.ts';

// Muse Code pela documentação (dev.meta.ai/docs/muse-code, 13/12/2026); o formato JSONL não é documentado, então os
// eventos abaixo são os formatos aceitos pelo adapter, não saída real. Contrato UNVERIFIED até um smoke com login.
const cwd = '/w/t';
const dir = mkdtempSync(path.join(os.tmpdir(), 'aer muse '));
afterAll(() => rmSync(dir, { recursive: true, force: true }));

describe('muse args (PHASE-29)', () => {
  it('exec --json with the prompt file, sandbox kept, never --yolo/--disable-sandbox', () => {
    const a = museArgs({ instructionsFile: '/tmp/p.md' });
    expect(a).toEqual(['exec', '--json', '--disable-approval', '--sandbox-network', 'restricted', '--prompt-file', '/tmp/p.md']);
    expect(a.join(' ')).not.toMatch(/--yolo|--disable-sandbox|--trust-workspace|unrestricted/);
    expect(museArgs({ instructionsFile: 'p', modelPreference: 'muse-spark-1.2' }).slice(-2)).toEqual(['--model', 'muse-spark-1.2']);
  });
});

describe('mapMuseEvent (tolerant)', () => {
  it('messages, file changes and usage in the flat and the item formats; unknown events are ignored', () => {
    expect(mapMuseEvent({ type: 'agent_message', text: 'pronto' }, cwd)).toEqual([{ type: 'message', text: 'pronto', visibleToUser: true }]);
    expect(mapMuseEvent({ type: 'item.completed', item: { type: 'agent_message', text: 'ok' } }, cwd)).toEqual([{ type: 'message', text: 'ok', visibleToUser: true }]);
    expect(mapMuseEvent({ type: 'item.started', item: { type: 'agent_message', text: 'parcial' } }, cwd)).toEqual([]);
    expect(mapMuseEvent({ type: 'item.completed', item: { type: 'file_change', changes: [{ path: '/w/t/src/a.ts', kind: 'add' }, { path: '/w/t/b.md' }] } }, cwd))
      .toEqual([{ type: 'file_change', relativePath: 'src/a.ts', kind: 'create' }, { type: 'file_change', relativePath: 'b.md', kind: 'modify' }]);
    expect(mapMuseEvent({ type: 'turn.completed', usage: { input_tokens: 10, output_tokens: 3 } }, cwd).map((e) => (e as { value: number }).value)).toEqual([10, 3]);
    expect(mapMuseEvent({ type: 'reasoning', text: 'segredo' }, cwd)).toEqual([]);
    expect(mapMuseEvent('não é objeto', cwd)).toEqual([]);
  });

  it('errors are classified; exit 0 ends the turn, other codes explain stderr', () => {
    expect(mapMuseEvent({ type: 'error', message: 'rate limit reached' }, cwd)).toEqual([{ type: 'error', code: 'RATE_LIMITED', userMessage: 'rate limit reached' }]);
    expect(museFinish(0, '')).toEqual([]);
    expect(museFinish(1, 'Error: not signed in. Run /login or set META_API_KEY')[0]).toMatchObject({ code: 'NOT_AUTHENTICATED' });
    expect(museFinish(2, 'unknown flag')[0]).toMatchObject({ code: 'USAGE_ERROR' });
  });
});

describe('MuseProvider with a fake muse binary', () => {
  const fake = path.join(dir, 'fake-muse.mjs');
  writeFileSync(fake, `const a = process.argv.slice(2);
if (a[0] === '--version') { console.log(process.env.FAKE_VERSION ?? 'muse 1.4.2'); process.exit(0); }
if (a[0] === 'exec') {
  console.log(JSON.stringify({ type: 'item.completed', item: { type: 'agent_message', text: 'feito: ' + a.includes('--prompt-file') } }));
  console.log(JSON.stringify({ type: 'turn.completed', usage: { input_tokens: 5, output_tokens: 2 } }));
  process.exit(Number(process.env.FAKE_EXIT ?? 0));
}
process.exit(2);
`);
  const adapter = createBaseAdapter(detectPlatform(), 'test');
  const provider = (env: Record<string, string> = {}) => new MuseProvider(adapter, { executable: process.execPath, prefixArgs: [fake], env: { ...process.env, ...env }, graceMs: 200 });

  it('probe: READY and UNVERIFIED inside the range; outside it UNSUPPORTED_VERSION; missing binary NOT_INSTALLED', async () => {
    expect(await provider().probe()).toMatchObject({ availability: 'READY', contractStatus: 'UNVERIFIED', version: '1.4.2' });
    expect(await provider({ FAKE_VERSION: 'muse 9.0.0' }).probe()).toMatchObject({ availability: 'UNSUPPORTED_VERSION' });
    expect(await new MuseProvider(adapter, { env: { PATH: dir } }).probe()).toMatchObject({ availability: 'NOT_INSTALLED' });
  });

  it('start: runs exec, maps the stream and finishes cleanly on exit 0', async () => {
    const instructionsFile = path.join(dir, 'prompt.md');
    writeFileSync(instructionsFile, 'faça X');
    const out: AgentStreamEvent[] = [];
    for await (const e of provider().start({ attemptId: 'a1', mode: 'WORKTREE_WRITE', workingDirectory: dir, instructionsFile, timeoutMs: 20_000, signal: new AbortController().signal } as never)) out.push(e);
    expect(out).toContainEqual({ type: 'message', text: 'feito: true', visibleToUser: true });
    expect(out.filter((e) => e.type === 'error')).toEqual([]);
  });
});
