import { mkdirSync, mkdtempSync, realpathSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProjectStore } from '@aer/persistence';
import { suggestSkills } from '@aer/security';
import { hookStates, loadHooks, runHooks } from '../src/hooks.ts';

// PHASE-38 (EVO-07): hooks aprovados por hash, fail-closed nos Before*, sem credenciais, nada roda sem aprovação
const node = process.execPath;
function project(hooks: unknown[]) {
  const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'aer hooks ')));
  mkdirSync(path.join(root, '.ases'), { recursive: true });
  writeFileSync(path.join(root, '.ases', 'hooks.json'), JSON.stringify({ schema: 'aer-hooks/1', hooks }));
  const store = ProjectStore.open(':memory:', { id: 'prj_hooks000001', name: 'h' });
  const approve = (id: string) => {
    const h = hookStates(root, store).states.find((x) => x.decl.id === id)!;
    store.appendEvent({ eventType: 'HookApproved', payload: { id, sha256: h.sha256 } });
  };
  return { root, store, approve };
}

describe('lifecycle hooks (EVR-029/031)', () => {
  it('invalid declarations and non-interceptable events are refused, never run', () => {
    const { root } = project([
      { id: 'ok', event: 'BeforeMerge', argv: [node, '-e', '0'] },
      { id: 'tool', event: 'BeforeToolUse', argv: [node, '-e', '0'] },
      { id: 'shell', event: 'BeforeTask', argv: 'rm -rf /' },
      { id: 'ok', event: 'AfterTask', argv: [node] },
    ]);
    const r = loadHooks(root);
    expect(r.hooks.map((h) => h.id)).toEqual(['ok']);
    expect(r.problems.join(' | ')).toMatch(/BeforeToolUse não é interceptável.*argv precisa ser uma lista.*id inválido ou repetido/);
  });

  it('pending hooks do not run; approval holds for the exact hash; editing the script makes it pending again', async () => {
    const { root, store, approve } = project([{ id: 'checa', event: 'BeforeMerge', argv: [node, 'checa.js'] }]);
    writeFileSync(path.join(root, 'checa.js'), 'process.exit(1)');
    expect(hookStates(root, store).states[0]!.state).toBe('PENDING');
    expect(await runHooks(root, store, 'BeforeMerge')).toEqual({ allowed: true, ran: [] }); // pendente não roda
    approve('checa');
    expect(hookStates(root, store).states[0]!.state).toBe('ACTIVE');
    const r = await runHooks(root, store, 'BeforeMerge');
    expect(r.allowed).toBe(false); // fail-closed: exit 1 veta
    expect(r.reason).toMatch(/hook checa \(BeforeMerge\) vetou/);
    writeFileSync(path.join(root, 'checa.js'), 'process.exit(0)');
    expect(hookStates(root, store).states[0]).toMatchObject({ state: 'PENDING', problem: 'mudou depois de aprovado: aprove de novo' });
    store.appendEvent({ eventType: 'HookRevoked', payload: { id: 'checa' } });
    expect(hookStates(root, store).states[0]!.state).toBe('REVOKED');
  });

  it('timeouts and missing commands veto Before*; After* never vetoes; AI credentials never reach the hook', async () => {
    const { root, store, approve } = project([
      { id: 'lento', event: 'BeforeTest', argv: [node, '-e', 'setTimeout(() => {}, 5000)'], timeoutSec: 1 },
      { id: 'sumido', event: 'BeforeReview', argv: ['comando-que-nao-existe-aer'] },
      { id: 'depois', event: 'AfterTask', argv: [node, '-e', 'process.exit(3)'] },
      { id: 'env', event: 'BeforeTask', argv: [node, '-e', "process.exit(process.env.OPENAI_API_KEY || process.env.ANTHROPIC_API_KEY ? 1 : (process.env.AER_TASK_ID === 'TAR-0001' ? 0 : 2))"] },
    ]);
    for (const id of ['lento', 'sumido', 'depois', 'env']) approve(id);
    expect((await runHooks(root, store, 'BeforeTest')).reason).toMatch(/tempo esgotado/);
    expect((await runHooks(root, store, 'BeforeReview')).reason).toMatch(/não executou: ENOENT/);
    expect(await runHooks(root, store, 'AfterTask')).toMatchObject({ allowed: true, ran: [{ id: 'depois', ok: false }] });
    process.env.OPENAI_API_KEY = 'sk-nao-deve-chegar';
    try {
      expect(await runHooks(root, store, 'BeforeTask', { task_id: 'TAR-0001' })).toMatchObject({ allowed: true });
    } finally {
      delete process.env.OPENAI_API_KEY;
    }
    expect(store.eventsSince(0, 100).filter((e) => e.eventType === 'HookRan').length).toBe(4);
  });
});

describe('skill suggestion per task (EVR-030)', () => {
  it('ranks approved skills by shared words with the task; unrelated ones are left out', () => {
    const r = suggestSkills({ title: 'Migração do banco de dados', description: 'criar migração reversível para a tabela de pedidos' }, [
      { id: 'EXT-0001', name: 'migracoes-sql', description: 'Como escrever migração reversível de banco' },
      { id: 'EXT-0002', name: 'animacoes', description: 'Animações de interface' },
    ]);
    expect(r.map((x) => x.id)).toEqual(['EXT-0001']);
    expect(r[0]!.shared).toEqual(expect.arrayContaining(['migracao', 'reversivel', 'banco']));
  });
});
