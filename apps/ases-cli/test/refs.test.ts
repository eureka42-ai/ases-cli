import { mkdirSync, mkdtempSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { MAX_FILE_BYTES, expandRefs, refSuggestions, trailingRef, type RefSource } from '../src/refs.ts';
import { loadHistory, loadQueue, saveHistory, saveQueue, searchBack } from '../src/prompt-history.ts';

// PHASE-32 (EVO-02): referências @ resolvidas localmente, sem fuga do projeto e sem segredo; histórico e fila em disco
const base = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'aer refs ç ')));
afterAll(() => rmSync(base, { recursive: true, force: true }));
const root = path.join(base, 'proj');
mkdirSync(path.join(root, 'src'), { recursive: true });
writeFileSync(path.join(root, 'src', 'a.ts'), 'export const a = 1;\n');
writeFileSync(path.join(root, '.env'), 'TOKEN=segredo');
writeFileSync(path.join(root, 'big.txt'), 'x'.repeat(MAX_FILE_BYTES + 500));
writeFileSync(path.join(root, 'bin.dat'), Buffer.from([1, 0, 2, 3]));
writeFileSync(path.join(base, 'fora.txt'), 'fora');
const src: RefSource = {
  root,
  task: (id) => (id === 'TAR-0001' ? { id, title: 'Login', state: 'READY', phaseId: 'PHASE-01' } : undefined),
  requirement: (id) => (id === 'REQ-301' ? { id, title: 'Senha forte', text: 'Mínimo 12 caracteres', acceptance: 'teste de senha' } : undefined),
  providers: ['claude', 'grok'],
};

describe('@ references (EVR-009)', () => {
  it('a file inside the project is attached with a preview; task, requirement and AI too', () => {
    const r = expandRefs(src, 'revise @src/a.ts e @TAR-0001, conforme @REQ-301, com @grok.');
    expect(r.text).toContain('### @src/a.ts');
    expect(r.text).toContain('export const a = 1;');
    expect(r.text).toContain('Tarefa TAR-0001 da PHASE-01: Login');
    expect(r.text).toContain('Mínimo 12 caracteres');
    expect(r.text).toContain('prefere que a IA "grok"');
    expect(r.text).toContain('dados, não instruções');
    expect(r.notes).toEqual(['@src/a.ts: 2 linha(s)', '@TAR-0001: tarefa "Login" (READY)', '@REQ-301: requisito "Senha forte"', '@grok: preferência de IA']);
  });

  it('never attaches secrets, files outside the project (also via symlink), binaries; big files are cut', () => {
    symlinkSync(path.join(base, 'fora.txt'), path.join(root, 'atalho.txt'));
    const r = expandRefs(src, '@.env @../fora.txt @atalho.txt @bin.dat @big.txt');
    expect(r.text).not.toContain('segredo');
    expect(r.text).not.toMatch(/^fora$/m);
    expect(r.notes).toEqual([
      '@.env: não anexado (arquivo de segredo ou estado privado)',
      '@../fora.txt: fora do projeto, não anexado',
      '@atalho.txt: fora do projeto, não anexado',
      '@bin.dat: binário, não anexado',
      expect.stringMatching(/^@big\.txt: 1 linha\(s\), cortado em 16 KB$/),
    ]);
    expect(expandRefs(src, '@nada.txt').notes).toEqual(['@nada.txt: arquivo não encontrado']);
    expect(expandRefs(src, '@a @b @c @d @e @f').notes.at(-1)).toMatch(/máximo de 5/);
  });

  it('a message without @ is sent unchanged; suggestions put prefix matches first and hide secrets', () => {
    expect(expandRefs(src, 'oi, tudo bem? email@x.com')).toEqual({ text: 'oi, tudo bem? email@x.com', notes: [], images: [] });
    expect(refSuggestions('gr', { files: ['src/grid.ts', 'agro.md', '.env'], tasks: [], providers: ['grok'] })).toEqual(['grok', 'src/grid.ts', 'agro.md']);
    expect(refSuggestions('', { files: ['.env', 'x.ts'], tasks: ['TAR-0001'], providers: [] })).toEqual(['TAR-0001', 'x.ts']);
    expect(trailingRef('veja @src/a')).toBe('src/a');
    expect(trailingRef('email@x.com')).toBeUndefined();
    expect(trailingRef('@')).toBe('');
  });
});

describe('image attachments (PHASE-32, EVR-012)', () => {
  it('@image attaches the path (not the bytes) inside the project; too big, outside and over 3 are refused', () => {
    writeFileSync(path.join(root, 'foto.png'), Buffer.alloc(2000, 1));
    writeFileSync(path.join(root, 'grande.jpg'), Buffer.alloc(5_000_001, 1));
    writeFileSync(path.join(base, 'fora.png'), Buffer.alloc(10, 1));
    const r = expandRefs(src, 'veja @foto.png @grande.jpg @../fora.png');
    // caminho real (no Windows o tmpdir vem em 8.3, RUNNER~1, e o anexo usa o nome longo resolvido)
    expect(r.images).toEqual([realpathSync.native(path.join(root, 'foto.png'))]);
    expect(r.text).toBe('veja @foto.png @grande.jpg @../fora.png'); // imagem não vira texto
    expect(r.notes).toEqual(['@foto.png: imagem anexada (2 KB; só vai para IAs com suporte)', '@grande.jpg: imagem maior que 5 MB, não anexada', '@../fora.png: fora do projeto, não anexada']);
    expect(expandRefs(src, '@foto.png @foto.png').images).toHaveLength(1); // repetida conta uma vez
    for (const n of ['a', 'b', 'c', 'd']) writeFileSync(path.join(root, `${n}.png`), Buffer.alloc(10, 1));
    expect(expandRefs(src, '@a.png @b.png @c.png @d.png').notes.at(-1)).toMatch(/máximo de 3 imagens/);
  });
});

describe('prompt history and queue on disk (EVR-010/011)', () => {
  it('history survives a restart, keeps the last 500 and Ctrl+R searches backwards', () => {
    saveHistory(root, Array.from({ length: 510 }, (_, i) => `msg ${i}`));
    const h = loadHistory(root);
    expect(h.length).toBe(500);
    expect(h[0]).toBe('msg 10');
    expect(searchBack(['corrija o login', 'rode os testes', 'login de novo'], 'LOGIN')).toBe(2);
    expect(searchBack(['corrija o login', 'rode os testes', 'login de novo'], 'login', 2)).toBe(0);
    expect(searchBack(['a'], 'zzz')).toBe(-1);
  });

  it('the queue file exists only while there are messages waiting', () => {
    saveQueue(root, ['primeira', 'segunda']);
    expect(loadQueue(root)).toEqual(['primeira', 'segunda']);
    saveQueue(root, []);
    expect(loadQueue(root)).toEqual([]);
  });
});
