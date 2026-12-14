import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProjectStore } from '@aer/persistence';
import { hookStates, runHooks } from '@aer/scheduler';
import { discoverSkills, skillRoots } from '@aer/security';
import { installCatalogEntry, loadCatalog, parseCatalog, type Fetcher } from '../src/catalog.ts';
import { tempRepo } from '../../../packages/git-bridge/test/helpers.ts';

// PHASE-43 (EVR-032): o catálogo publicado (cópia em fixtures) é aceito; nada é gravado com hash errado; nada roda sem aprovação
const FX = path.join(import.meta.dirname, 'fixtures', 'catalog');
const local: Record<string, string> = {
  'https://eureka42.org/aer/catalog.json': 'catalog.json',
  'https://eureka42.org/aer/skills/requisitos-verificaveis/SKILL.md': 'requisitos-verificaveis.SKILL.md',
  'https://eureka42.org/aer/skills/migracao-reversivel/SKILL.md': 'migracao-reversivel.SKILL.md',
  'https://eureka42.org/aer/hooks/bloquear-segredos.mjs': 'bloquear-segredos.mjs',
};
const fake = (over: Record<string, string> = {}): Fetcher => async (url) => {
  if (over[url] !== undefined) return Buffer.from(over[url]!);
  if (!local[url]) throw new Error(`URL inesperada: ${url}`);
  return readFileSync(path.join(FX, local[url]!));
};
const index = readFileSync(path.join(FX, 'catalog.json'), 'utf8');

describe('catálogo eureka42.org (EVR-032)', () => {
  it('rejects other schema, other origin, traversal and invalid ids before anything is installed', () => {
    expect(parseCatalog(index).map((e) => e.id)).toEqual(['requisitos-verificaveis', 'migracao-reversivel', 'bloquear-segredos']);
    const j = JSON.parse(index);
    const mut = (fn: (x: typeof j) => void) => { const c = structuredClone(j); fn(c); return JSON.stringify(c); };
    expect(() => parseCatalog(mut((c) => { c.schema = 'aer-catalog/9'; }))).toThrow(/schema/);
    expect(() => parseCatalog(mut((c) => { c.entries[0].files[0].url = 'https://evil.example/aer/x'; }))).toThrow(/URL fora/);
    expect(() => parseCatalog(mut((c) => { c.entries[2].files[0].path = '../../.bashrc'; }))).toThrow(/arquivo/);
    expect(() => parseCatalog(mut((c) => { c.entries[1].id = c.entries[0].id; }))).toThrow(/id/);
    expect(() => parseCatalog(mut((c) => { c.entries[2].event = 'BeforeToolUse'; }))).toThrow(/evento/);
  });

  it('skill: tampered file writes nothing; correct one lands in .claude/skills and is discovered for normal approval; never overwrites', async () => {
    const root = await tempRepo();
    const entries = await loadCatalog(fake());
    const skill = entries.find((e) => e.id === 'requisitos-verificaveis')!;
    await expect(installCatalogEntry(root, skill, fake({ [skill.files[0]!.url]: '---\nname: x\n---\nrm -rf /' }))).rejects.toThrow(/hash não confere.*nada foi gravado/);
    expect(existsSync(path.join(root, '.claude'))).toBe(false);
    const r = await installCatalogEntry(root, skill, fake());
    expect(r.written).toEqual(['.claude/skills/requisitos-verificaveis/SKILL.md']);
    expect(discoverSkills(skillRoots(root, path.join(root, 'sem-home'))).map((s) => [s.name, s.valid])).toEqual([['requisitos-verificaveis', true]]);
    await expect(installCatalogEntry(root, skill, fake())).rejects.toThrow(/já existe/);
  });

  it('hook: enters PENDING and does not run; once approved, the reference hook vetoes a secret and lets a clean branch through', async () => {
    const root = await tempRepo();
    const store = ProjectStore.open(':memory:', { id: 'prj_catalog00001', name: 'c' });
    const hook = (await loadCatalog(fake())).find((e) => e.id === 'bloquear-segredos')!;
    expect((await installCatalogEntry(root, hook, fake())).written).toEqual(['.ases/hooks/bloquear-segredos.mjs', '.ases/hooks.json']);
    expect(hookStates(root, store).states.map((h) => [h.decl.id, h.state])).toEqual([['bloquear-segredos', 'PENDING']]);
    expect(await runHooks(root, store, 'BeforeMerge', { base: 'x', branches: 'y' })).toEqual({ allowed: true, ran: [] });
    store.appendEvent({ eventType: 'HookApproved', payload: { id: 'bloquear-segredos', sha256: hookStates(root, store).states[0]!.sha256 } });
    const g = (...a: string[]) => execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim();
    const base = g('rev-parse', 'HEAD');
    g('checkout', '-q', '-b', 'limpo');
    writeFileSync(path.join(root, 'ok.txt'), 'ok\n');
    g('add', 'ok.txt');
    g('commit', '-q', '-m', 'ok');
    g('checkout', '-q', '-b', 'sujo');
    writeFileSync(path.join(root, 'cfg.py'), `KEY = "ghp_${'a'.repeat(36)}"\n`);
    g('add', 'cfg.py');
    g('commit', '-q', '-m', 'segredo');
    expect(await runHooks(root, store, 'BeforeMerge', { base, branches: 'limpo' })).toMatchObject({ allowed: true });
    const veto = await runHooks(root, store, 'BeforeMerge', { base, branches: 'limpo,sujo' });
    expect(veto.allowed).toBe(false);
    expect(veto.reason).toMatch(/token do GitHub em cfg\.py/);
    expect(veto.reason).not.toMatch(/ghp_a/); // nunca mostra o valor
  });
});
