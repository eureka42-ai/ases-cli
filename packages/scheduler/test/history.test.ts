import { describe, expect, it } from 'vitest';
import type { EventEnvelope } from '@aer/contracts';
import { assignProviders, historyScore, providerHistory, type ProviderHistory } from '../src/chat-plan.ts';

// PHASE-35 (EVO-04, EVR-017): escolha explicável pelo histórico por tipo de tarefa; amostra pequena = neutra; sem marca
const plan = (kind: 'code' | 'test' | 'docs', n = 1) => ({ tasks: Array.from({ length: n }, (_, i) => ({ title: `t${i}`, instructions: 'x', kind, dependsOn: [] })) });
const base = { main: 'main', busy: {}, limits: {}, consented: new Set<string>() };

describe('history-based assignment (EVR-017)', () => {
  it('with no or small history the choice is neutral and alphabetical (no brand ranking)', () => {
    const a = assignProviders(plan('code'), { ...base, ready: ['zeta', 'alfa', 'main'] });
    expect(a.tasks[0]!.provider).toBe('alfa');
    expect(a.reasons[0]).toMatch(/sem histórico suficiente em code \(0 tentativa/);
    const small: ProviderHistory = { zeta: { code: { attempts: 2, ok: 2, reworks: 0 } } };
    expect(assignProviders(plan('code'), { ...base, ready: ['zeta', 'alfa', 'main'], history: small }).tasks[0]!.provider).toBe('alfa');
  });

  it('the best history IN THAT KIND wins among equally busy AIs; reworks count against', () => {
    const h: ProviderHistory = {
      zeta: { code: { attempts: 5, ok: 5, reworks: 0 }, docs: { attempts: 4, ok: 1, reworks: 0 } },
      alfa: { code: { attempts: 5, ok: 2, reworks: 2 }, docs: { attempts: 4, ok: 4, reworks: 0 } },
    };
    const code = assignProviders(plan('code'), { ...base, ready: ['alfa', 'zeta', 'main'], history: h });
    expect(code.tasks[0]!.provider).toBe('zeta');
    expect(code.reasons[0]).toBe('zeta: melhor histórico em code (5 de 5 tentativas ok, 0 refação(ões))');
    expect(assignProviders(plan('docs'), { ...base, ready: ['alfa', 'zeta', 'main'], history: h }).tasks[0]!.provider).toBe('alfa');
    expect(historyScore(h, 'alfa', 'code')).toBeLessThan(historyScore(h, 'zeta', 'code')!);
  });

  it('load still spreads parallel work: the second task goes to the other AI', () => {
    const h: ProviderHistory = { zeta: { code: { attempts: 5, ok: 5, reworks: 0 } } };
    const a = assignProviders(plan('code', 2), { ...base, ready: ['alfa', 'zeta', 'main'], history: h });
    expect(a.tasks.map((t) => t.provider)).toEqual(['zeta', 'alfa']);
    expect(a.reasons[1]).toBe('alfa: a menos ocupada');
  });

  it('providerHistory reads kinds, attempts, successes and reworks from events', () => {
    const ev = (eventType: string, taskId: string, attemptId: string | null, payload: Record<string, unknown>) => ({ eventType, taskId, attemptId, payload }) as unknown as EventEnvelope;
    const h = providerHistory([
      ev('TaskKindAssigned', 'TAR-0001', null, { kind: 'test' }),
      ev('AttemptStarted', 'TAR-0001', 'ATT-0001', { providerId: 'codex:gpt-6' }),
      ev('AttemptExited', 'TAR-0001', 'ATT-0001', { state: 'EXITED', exitCode: 0 }),
      ev('TaskReworkRequested', 'TAR-0001', null, {}),
      ev('AttemptStarted', 'TAR-0002', 'ATT-0002', { providerId: 'kimi' }),
    ]);
    expect(h).toEqual({ codex: { test: { attempts: 1, ok: 1, reworks: 1 } }, kimi: { other: { attempts: 1, ok: 0, reworks: 0 } } });
  });
});

describe('critical path (EVR-018)', async () => {
  const { criticalPath } = await import('../src/plan.ts');
  it('the longest open dependency chain; completed tasks do not count', () => {
    const t = (id: string, dependsOn: string[] = [], state = 'READY') => ({ id, state, dependsOn });
    expect(criticalPath([t('TAR-0001'), t('TAR-0002', ['TAR-0001']), t('TAR-0003', ['TAR-0002']), t('TAR-0004', ['TAR-0001'])])).toEqual(['TAR-0001', 'TAR-0002', 'TAR-0003']);
    expect(criticalPath([t('TAR-0001', [], 'COMPLETED'), t('TAR-0002', ['TAR-0001'])])).toEqual(['TAR-0002']);
    expect(criticalPath([])).toEqual([]);
  });
});
