import { describe, expect, it } from 'vitest';
import { argCompletion, type ArgCtx } from '../src/arg-complete.ts';
import { filterMenu } from '../src/chat-commands.ts';

// PHASE-32 (EVR-009): todo `/comando` sugere os argumentos da posição atual, sem precisar digitar tudo
const ctx: ArgCtx = {
  providers: ['claude', 'codex', 'grok'],
  tasks: [{ id: 'TAR-0001', state: 'REVIEW', title: 'Login' }, { id: 'TAR-0002', state: 'READY', title: 'Cadastro' }, { id: 'TAR-0003', state: 'COMPLETED', title: 'Base' }],
  phases: [{ id: 'PHASE-01', state: 'RUNNING', title: 'Começo' }],
  lessons: [{ id: 'LES-0001', state: 'PROPOSED' }, { id: 'LES-0002', state: 'ACTIVE' }],
  issues: [{ id: 'ISS-0001', state: 'OPEN', title: 'Falha no login' }, { id: 'ISS-0002', state: 'RESOLVED', title: 'Velho' }],
  extensions: [{ id: 'EXT-0001', name: 'skill' }],
  approvals: [{ id: 'APR-0001' }],
  clouds: ['google', 'onedrive'],
};
const values = (cmd: string, args: string) => argCompletion(cmd, args, ctx)?.items.map((i) => i.value);

describe('argument completion (EVR-009)', () => {
  it('fixed options per position, narrowed by what was typed (prefix first, then contains)', () => {
    expect(values('/config', '')).toContain('modo');
    expect(values('/config', 'mo')).toEqual(['modo']);
    expect(values('/config', 'modo ')).toEqual(['manual', 'auto', 'hybrid']);
    expect(values('/config', 'modo a')).toEqual(['auto', 'manual']);
    expect(values('/config', 'consentir ')).toEqual(['todas', 'claude', 'codex', 'grok']);
    expect(values('/fila', '')).toEqual(['reenviar', 'limpar']);
    expect(values('/sincronizar', 'nu')).toEqual(['nuvem']);
    expect(values('/conectar', '')).toEqual(['google', 'onedrive']);
  });

  it('project data: AIs, tasks by state, open issues, proposed lessons, phases and states', () => {
    expect(values('/ia', 'g')).toEqual(['grok']);
    expect(values('/aceitar', '')).toEqual(['TAR-0001']);
    expect(values('/trocar', '')).toEqual(['TAR-0001', 'TAR-0002']);
    expect(values('/trocar', 'TAR-0002 c')).toEqual(['claude', 'codex']);
    expect(values('/problema', 'resolver ')).toEqual(['ISS-0001']);
    expect(values('/licao', 'aprovar ')).toEqual(['LES-0001']);
    expect(values('/phase', 'move PHASE-01 COMP')).toEqual(['COMPLETED']);
    expect(values('/task', 'move TAR-0002 REA')).toEqual(['READY']);
  });

  it('an exact value or free text stops suggesting; `more` tells whether another argument follows', () => {
    expect(argCompletion('/config', 'modo auto', ctx)).toMatchObject({ items: [], more: false });
    expect(argCompletion('/config', 'tema', ctx)).toMatchObject({ items: [], more: true });
    expect(argCompletion('/config', 'teste npm', ctx)).toBeUndefined();
    expect(argCompletion('/refazer', 'TAR-0001 porque sim', ctx)).toBeUndefined();
    expect(argCompletion('/sobre', '', ctx)).toBeUndefined();
  });

  it('technical commands are in the / menu too, after the chat ones', () => {
    const names = filterMenu('/t').map((m) => m.cmd);
    expect(names.slice(0, 2)).toEqual(['/tarefas', '/trocar']);
    expect(names).toEqual(expect.arrayContaining(['/tasks', '/task', '/test']));
  });
});
