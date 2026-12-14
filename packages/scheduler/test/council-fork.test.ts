import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProjectStore } from '@aer/persistence';
import { createBaseAdapter, detectPlatform } from '@aer/platform-core';
import type { AgentProvider } from '@aer/provider-sdk';
import { SimulatorProvider } from '@aer/provider-simulator';
import { assignCouncil, closeFork, compareFork, createFork, forkAlternatives, runCouncil, type WorkerDeps } from '../src/index.ts';
import { tempRepo } from '../../git-bridge/test/helpers.ts';

// PHASE-40 (EVO-09): conselho com pareceres independentes e fork com escolha explícita
const adapter = createBaseAdapter(detectPlatform(), 'test');
const sims = (): Record<string, AgentProvider> => Object.fromEntries(['simulator', 'simulator-2', 'simulator-3'].map((id) => [id, new SimulatorProvider(adapter, { id: id as 'simulator', graceMs: 200 })]));

describe('council (EVR-037/038)', () => {
  it('each profile goes to a different AI when possible; opinions independent, then a moderated synthesis; report and event', async () => {
    expect(assignCouncil(['arquiteto', 'segurança', 'qualidade'], ['a', 'b', 'c']).map((x) => x.provider)).toEqual(['a', 'b', 'c']);
    expect(assignCouncil(['arquiteto', 'segurança'], ['a']).map((x) => x.provider)).toEqual(['a', 'a']); // uma só IA: avisa pela lista
    const root = await tempRepo();
    const s = ProjectStore.open(':memory:', { id: 'prj_council00001', name: 'c' });
    const d: WorkerDeps = { root, mutate: (fn) => fn(s), providers: sims(), ttlMs: 30_000, timeoutMs: 15_000, consented: new Set() };
    const r = await runCouncil(d, { question: 'Devemos trocar SQLite por Postgres?', profiles: ['arquiteto', 'dados', 'performance'], ready: ['simulator', 'simulator-2', 'simulator-3'], moderator: 'simulator', signal: new AbortController().signal });
    expect(r.opinions.map((o) => [o.profile, o.provider, o.ok])).toEqual([['arquiteto', 'simulator', true], ['dados', 'simulator-2', true], ['performance', 'simulator-3', true]]);
    expect(r.synthesis.length).toBeGreaterThan(0);
    const report = readFileSync(path.join(root, r.reportPath), 'utf8');
    expect(report).toMatch(/Não é votação: a decisão é humana/);
    expect(s.eventsSince(0, 100).filter((e) => e.eventType === 'CouncilHeld')[0]!.payload).toMatchObject({ id: 'CNS-0001', valid: 3 });
    // IA real sem consentimento não responde (nada é enviado)
    const r2 = await runCouncil({ ...d, providers: { ...sims(), codex: { ...sims().simulator!, id: 'codex', requiresConsent: true } as AgentProvider } }, { question: 'x?', profiles: ['qualidade'], ready: ['codex'], moderator: 'simulator', signal: new AbortController().signal });
    expect(r2.opinions[0]).toMatchObject({ ok: false, reason: 'CONSENT_REQUIRED: codex' });
    expect(existsSync(path.join(root, '.ases', 'worktrees'))).toBe(true);
  }, 60_000);
});

describe('fork (EVR-039/040)', () => {
  it('alternatives share requirements; the original waits blocked; choosing cancels the others and records the choice', async () => {
    const root = await tempRepo();
    const s = ProjectStore.open(':memory:', { id: 'prj_fork00000001', name: 'f' });
    const ph = s.createPhase('F');
    const t = s.createTask({ phaseId: ph, title: 'Cache', description: 'adicionar cache', reqs: ['AER-REQ-999'] });
    expect(() => createFork(s, t, ['codex'])).toThrow(/de 2 a 3/);
    expect(() => createFork(s, t, ['a', 'b', 'c', 'd'])).toThrow(/de 2 a 3/);
    const alts = createFork(s, t, ['codex', 'grok']);
    expect(alts).toHaveLength(2);
    expect(s.getTask(t)!.state).toBe('BLOCKED');
    expect(alts.map((x) => s.getTask(x)!.reqs)).toEqual([['AER-REQ-999'], ['AER-REQ-999']]);
    expect(alts.map((x) => s.getTask(x)!.provider)).toEqual(['codex', 'grok']);
    expect(forkAlternatives(s, t)).toEqual(alts);
    expect((await compareFork(s, root, t)).map((r) => [r.provider, r.diff])).toEqual([['codex', 'ainda não rodou'], ['grok', 'ainda não rodou']]);
    expect(() => closeFork(s, t, 'TAR-9999', 'x')).toThrow(/não é alternativa/);
    expect(closeFork(s, t, alts[0]!, 'mais simples')).toEqual([alts[1]]);
    expect([t, alts[1]!].map((x) => s.getTask(x)!.state)).toEqual(['CANCELLED', 'CANCELLED']);
    expect(s.eventsSince(0, 200).filter((e) => e.eventType === 'ForkChosen')[0]!.payload).toEqual({ chosen: alts[0], rejected: [alts[1]], reason: 'mais simples' });
    const running = s.createTask({ phaseId: ph, title: 'em andamento' });
    s.transitionTask(running, 'READY', s.getTask(running)!.version, 'x');
    s.reserveTask(running, { ownerId: 'o', ttlMs: 60_000, explanation: 'x' });
    expect(() => createFork(s, running, ['a', 'b'])).toThrow(/antes de a tarefa começar/);
  });
});
