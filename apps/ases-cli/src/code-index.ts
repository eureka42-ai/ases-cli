// PHASE-39 (EVO-08, EVR-033..036, AER-REQ-283..286, ADR-0022): índice LOCAL do código, incremental pelo hash de blob do
// git (`git ls-files -s`): só arquivos versionados, sem segredos, sem binários, até 1 MB. Símbolos, imports e citações de
// requisitos são EXTRAÍDOS por expressões simples (não é um compilador); a ligação manual (tarefa → requisito) vem do
// banco. Nada sai da máquina. Cada resultado cita arquivo:linha e o hash do arquivo, e um arquivo que mudou é relido.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { isSecretFile } from './sync.ts';

export const INDEX_SCHEMA = 'aer-code-index/1';
const MAX_BYTES = 1_000_000;
const CODE = /\.(ts|tsx|js|jsx|mjs|cjs|py|go|rs|java|kt|php|rb|cs|c|h|cpp|hpp|swift|sql|sh|md|json|yml|yaml|toml|css|html)$/i;

export interface Symbol { name: string; kind: string; line: number }
export interface FileEntry { blob: string; lines: number; symbols: Symbol[]; imports: string[]; reqs: { id: string; line: number }[] }
export interface CodeIndex { schema: string; commit: string | null; files: Record<string, FileEntry> }

const SYMBOL_RULES: [RegExp, string][] = [
  [/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s*\*?\s*([A-Za-z_$][\w$]*)/, 'function'],
  [/^\s*(?:export\s+)?(?:default\s+)?(?:abstract\s+)?class\s+([A-Za-z_$][\w$]*)/, 'class'],
  [/^\s*(?:export\s+)?(?:interface|type)\s+([A-Za-z_$][\w$]*)/, 'type'],
  [/^\s*export\s+(?:const|let|var)\s+([A-Za-z_$][\w$]*)/, 'const'],
  [/^\s*(?:async\s+)?def\s+([A-Za-z_][\w]*)/, 'function'],
  [/^\s*class\s+([A-Za-z_][\w]*)\s*[(:]/, 'class'],
  [/^\s*func\s+(?:\([^)]*\)\s*)?([A-Za-z_][\w]*)/, 'function'],
  [/^\s*(?:pub\s+)?fn\s+([A-Za-z_][\w]*)/, 'function'],
];
const IMPORT_RULES = [/\bfrom\s+['"]([^'"]+)['"]/, /\bimport\s+['"]([^'"]+)['"]/, /\brequire\(\s*['"]([^'"]+)['"]\s*\)/, /^\s*from\s+([\w.]+)\s+import\b/, /^\s*import\s+([\w.]+)\s*$/];
const REQ_RE = /\b((?:AER-)?REQ-\d{3,})\b/g;

/** Extrai símbolos, imports e citações de requisitos de um arquivo (linha a linha, 1-based). */
export function extract(text: string): Omit<FileEntry, 'blob'> {
  const symbols: Symbol[] = [];
  const imports = new Set<string>();
  const reqs: { id: string; line: number }[] = [];
  const lines = text.split('\n');
  lines.forEach((l, i) => {
    for (const [re, kind] of SYMBOL_RULES) {
      const m = re.exec(l);
      if (m) {
        symbols.push({ name: m[1]!, kind, line: i + 1 });
        break;
      }
    }
    for (const re of IMPORT_RULES) {
      const m = re.exec(l);
      if (m) imports.add(m[1]!);
    }
    for (const m of l.matchAll(REQ_RE)) reqs.push({ id: m[1]!, line: i + 1 });
  });
  return { lines: lines.length, symbols, imports: [...imports], reqs };
}

const indexFile = (root: string) => path.join(root, '.ases', 'index', 'code-index.json');

function git(root: string, args: string[]): string {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, stdio: ['ignore', 'pipe', 'ignore'] });
}

/** Atualiza o índice: relê só os arquivos cujo blob mudou; remove os que saíram. Devolve quantos foram relidos. */
export function updateIndex(root: string): { index: CodeIndex; reread: number; removed: number } {
  let prev: CodeIndex = { schema: INDEX_SCHEMA, commit: null, files: {} };
  try {
    const j = JSON.parse(readFileSync(indexFile(root), 'utf8')) as CodeIndex;
    if (j.schema === INDEX_SCHEMA) prev = j;
  } catch {
    // sem índice ou de outra versão: começa do zero
  }
  const files: Record<string, FileEntry> = {};
  let reread = 0;
  // modificados no disco (não commitados): o hash é calculado do conteúdo atual, no formato do git (sha1 de "blob <n>\0…")
  let dirty = new Set<string>();
  try {
    dirty = new Set(git(root, ['diff', '--name-only', 'HEAD']).split('\n').filter(Boolean));
  } catch {
    // sem commit ainda: tudo é lido do disco
  }
  for (const line of git(root, ['ls-files', '-s']).split('\n')) {
    const m = /^\d+ ([0-9a-f]+) \d+\t(.+)$/.exec(line);
    if (!m) continue;
    const [, blob, rel] = m as unknown as [string, string, string];
    if (!CODE.test(rel) || isSecretFile(rel) || rel.startsWith('.ases/')) continue;
    const old = prev.files[rel];
    if (!dirty.has(rel) && old && old.blob === blob) {
      files[rel] = old; // não mudou: nem é lido
      continue;
    }
    const abs = path.join(root, rel);
    if (!existsSync(abs)) continue;
    const buf = readFileSync(abs);
    if (buf.length > MAX_BYTES || buf.subarray(0, 8000).includes(0)) continue;
    const current = dirty.has(rel) ? createHash('sha1').update(`blob ${buf.length}\0`).update(buf).digest('hex') : blob;
    if (old && old.blob === current) {
      files[rel] = old;
      continue;
    }
    files[rel] = { blob: current, ...extract(buf.toString('utf8')) };
    reread++;
  }
  const removed = Object.keys(prev.files).filter((f) => !files[f]).length;
  let commit: string | null = null;
  try {
    commit = git(root, ['rev-parse', 'HEAD']).trim();
  } catch {
    // repositório sem commit
  }
  const index: CodeIndex = { schema: INDEX_SCHEMA, commit, files };
  mkdirSync(path.dirname(indexFile(root)), { recursive: true });
  const tmp = `${indexFile(root)}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(index));
  renameSync(tmp, indexFile(root));
  return { index, reread, removed };
}

export interface Hit { file: string; line: number; text: string; blob: string }

/** Busca lexical (todas as palavras na mesma linha), com citação arquivo:linha e hash; relê arquivos do índice. */
export function search(root: string, index: CodeIndex, query: string, max = 20): Hit[] {
  const terms = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits: Hit[] = [];
  for (const [file, e] of Object.entries(index.files)) {
    const text = readFileSync(path.join(root, file), 'utf8');
    text.split('\n').forEach((l, i) => {
      if (hits.length < max && terms.every((t) => l.toLowerCase().includes(t))) hits.push({ file, line: i + 1, text: l.trim().slice(0, 160), blob: e.blob });
    });
    if (hits.length >= max) break;
  }
  return hits;
}

export const findSymbol = (index: CodeIndex, name: string) => Object.entries(index.files).flatMap(([file, e]) => e.symbols.filter((s) => s.name === name || s.name.toLowerCase() === name.toLowerCase()).map((s) => ({ file, ...s, blob: e.blob })));

/** Impacto: quem importa o arquivo (por caminho relativo resolvido ou nome do módulo). */
export function importers(index: CodeIndex, target: string): string[] {
  const base = target.replace(/\.(ts|tsx|js|jsx|mjs|cjs)$/, '');
  return Object.entries(index.files).filter(([file, e]) => file !== target && e.imports.some((imp) => {
    if (!imp.startsWith('.')) return false;
    const resolved = path.posix.normalize(path.posix.join(path.posix.dirname(file), imp)).replace(/\.(ts|tsx|js|jsx|mjs|cjs)$/, '');
    return resolved === base || resolved === `${base}/index` || `${resolved}/index` === base;
  })).map(([file]) => file).sort();
}

/** Grafo requisito ↔ código: citações EXTRAÍDAS do código (não inferidas). */
export const requirementRefs = (index: CodeIndex, reqId: string) => Object.entries(index.files).flatMap(([file, e]) => e.reqs.filter((r) => r.id === reqId).map((r) => ({ file, line: r.line, blob: e.blob })));
