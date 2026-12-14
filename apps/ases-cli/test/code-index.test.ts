import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { extract, findSymbol, importers, requirementRefs, search, updateIndex } from '../src/code-index.ts';
import { tempRepo } from '../../../packages/git-bridge/test/helpers.ts';

// PHASE-39 (EVO-08): índice local incremental pelo hash do git; citações arquivo:linha@hash; sem segredos nem .ases
const g = (cwd: string, ...a: string[]) => execFileSync('git', a, { cwd, encoding: 'utf8' }).trim();

describe('code index (EVR-033..036)', () => {
  it('extracts symbols, imports and requirement citations per line', () => {
    const e = extract("import { a } from './a.ts';\n// AER-REQ-060: sem fuga\nexport async function busca(x) {}\nexport class Motor {}\nexport interface Opcao {}\ndef soma(a, b):\n");
    expect(e.symbols.map((s) => `${s.kind}:${s.name}@${s.line}`)).toEqual(['function:busca@3', 'class:Motor@4', 'type:Opcao@5', 'function:soma@6']);
    expect(e.imports).toEqual(['./a.ts']);
    expect(e.reqs).toEqual([{ id: 'AER-REQ-060', line: 2 }]);
  });

  it('incremental by git blob hash; modified files re-read with the same hash git would compute; secrets and .ases never indexed', async () => {
    const root = await tempRepo();
    mkdirSync(path.join(root, 'src'), { recursive: true });
    mkdirSync(path.join(root, '.ases'), { recursive: true });
    writeFileSync(path.join(root, 'src', 'a.ts'), "export function alvo() { return 1 }\n");
    writeFileSync(path.join(root, 'src', 'b.ts'), "import { alvo } from './a.ts';\n// REQ-301 cobre isto\nexport const usa = alvo();\n");
    writeFileSync(path.join(root, '.env'), 'TOKEN=segredo\n');
    writeFileSync(path.join(root, '.ases', 'x.ts'), 'export function interno() {}\n');
    g(root, 'add', '-A', '-f');
    g(root, 'commit', '-q', '-m', 'base');
    const first = updateIndex(root);
    expect(Object.keys(first.index.files)).toEqual(expect.arrayContaining(['src/a.ts', 'src/b.ts']));
    expect(first.index.files['.env']).toBeUndefined();
    expect(first.index.files['.ases/x.ts']).toBeUndefined();
    expect(updateIndex(root).reread).toBe(0); // nada mudou: nada relido
    writeFileSync(path.join(root, 'src', 'a.ts'), "export function alvo() { return 2 }\nexport function nova() {}\n");
    const after = updateIndex(root);
    expect(after.reread).toBe(1);
    expect(after.index.files['src/a.ts']!.blob).toBe(g(root, 'hash-object', 'src/a.ts')); // mesmo hash do git
    expect(findSymbol(after.index, 'nova')).toEqual([{ file: 'src/a.ts', name: 'nova', kind: 'function', line: 2, blob: after.index.files['src/a.ts']!.blob }]);
    expect(search(root, after.index, 'usa alvo')[0]).toMatchObject({ file: 'src/b.ts', line: 3 });
    expect(importers(after.index, 'src/a.ts')).toEqual(['src/b.ts']);
    expect(requirementRefs(after.index, 'REQ-301')).toEqual([{ file: 'src/b.ts', line: 2, blob: after.index.files['src/b.ts']!.blob }]);
    g(root, 'rm', '-q', 'src/b.ts');
    expect(updateIndex(root).removed).toBe(1);
  });
});
