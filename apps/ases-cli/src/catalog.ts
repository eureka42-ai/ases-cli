// PHASE-43 (EVR-032, AER-REQ-282): catálogo comunitário opcional no eureka42.org. Só por comando explícito; origem fixa,
// sem seguir redirecionamento, com limite de tamanho; todos os hashes conferidos ANTES de gravar qualquer arquivo; nunca
// sobrescreve; o que é instalado não roda: a Skill passa pelo /ext (discover/approve) e o hook entra PENDENTE (/hooks aprovar).
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

export const CATALOG_ORIGIN = 'https://eureka42.org';
export const CATALOG_URL = `${CATALOG_ORIGIN}/aer/catalog.json`;
const MAX_INDEX = 256 * 1024;
const MAX_FILE = 1024 * 1024;
const HOOK_EVENTS = ['BeforePlan', 'BeforeTask', 'BeforeTest', 'BeforeReview', 'BeforeMerge', 'AfterTask', 'OnProviderFailure'];

export interface CatalogFile { path: string; url: string; sha256: string; bytes: number }
export interface CatalogEntry {
  id: string; kind: 'skill' | 'hook'; event?: string; version: string; license: string; network: boolean; publisher: string;
  summary: Record<string, string>; tests: string; review: { agent: string; human: string; at: string }; files: CatalogFile[];
}
export type Fetcher = (url: string, max: number) => Promise<Buffer>;

/** Busca padrão: só https no domínio do catálogo, sem redirecionamento, com tempo e tamanho limitados. */
export const httpFetch: Fetcher = async (url, max) => {
  const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15_000) });
  if (!res.ok) throw new Error(`HTTP ${res.status} em ${url}`);
  const buf = Buffer.from(await res.arrayBuffer());
  if (buf.length > max) throw new Error(`${url}: ${buf.length} bytes passa do limite de ${max}`);
  return buf;
};

const ID_RE = /^[a-z0-9][a-z0-9-]{1,63}$/;
const NAME_RE = /^[A-Za-z0-9._-]+$/;

/** Valida o índice inteiro; qualquer item fora das regras invalida o catálogo (não instala pela metade). */
export function parseCatalog(text: string, origin = CATALOG_ORIGIN): CatalogEntry[] {
  const j = JSON.parse(text) as { schema?: unknown; origin?: unknown; entries?: unknown };
  if (j.schema !== 'aer-catalog/1') throw new Error(`schema desconhecido: ${String(j.schema)}`);
  if (j.origin !== origin || !Array.isArray(j.entries)) throw new Error('catálogo de outra origem ou sem itens');
  const ids = new Set<string>();
  for (const e of j.entries as CatalogEntry[]) {
    const bad = (why: string) => new Error(`item inválido ${String(e?.id)}: ${why}`);
    if (!ID_RE.test(String(e.id)) || ids.has(e.id)) throw bad('id');
    ids.add(e.id);
    if (e.kind !== 'skill' && e.kind !== 'hook') throw bad('tipo');
    if (!Array.isArray(e.files) || !e.files.length) throw bad('sem arquivos');
    if (e.kind === 'hook' && (!HOOK_EVENTS.includes(String(e.event)) || e.files.length !== 1)) throw bad('hook precisa de um evento interceptável e um arquivo');
    if (e.kind === 'skill' && !e.files.some((f) => f.path === 'SKILL.md')) throw bad('Skill sem SKILL.md');
    for (const f of e.files) {
      if (!NAME_RE.test(f.path) || !/^[0-9a-f]{64}$/.test(f.sha256) || !(f.bytes > 0 && f.bytes <= MAX_FILE)) throw bad(`arquivo ${f.path}`);
      const u = new URL(f.url);
      if (u.origin !== origin || !u.pathname.startsWith('/aer/') || u.search || u.hash) throw bad(`URL fora de ${origin}/aer/`);
    }
  }
  return j.entries as CatalogEntry[];
}

export async function loadCatalog(fetcher: Fetcher = httpFetch, url = CATALOG_URL): Promise<CatalogEntry[]> {
  return parseCatalog((await fetcher(url, MAX_INDEX)).toString('utf8'), new URL(url).origin);
}

/** Instala um item: baixa e confere tudo em memória, depois grava. Devolve o que o usuário precisa fazer em seguida. */
export async function installCatalogEntry(root: string, entry: CatalogEntry, fetcher: Fetcher = httpFetch): Promise<{ written: string[]; next: string }> {
  const blobs = new Map<string, Buffer>();
  for (const f of entry.files) {
    const buf = await fetcher(f.url, MAX_FILE);
    const sha = createHash('sha256').update(buf).digest('hex');
    if (sha !== f.sha256 || buf.length !== f.bytes) throw new Error(`hash não confere em ${f.path} (esperado ${f.sha256.slice(0, 12)}, veio ${sha.slice(0, 12)}); nada foi gravado`);
    blobs.set(f.path, buf);
  }
  if (entry.kind === 'skill') {
    const dir = path.join(root, '.claude', 'skills', entry.id);
    if (existsSync(dir)) throw new Error(`${path.relative(root, dir)} já existe; nada foi sobrescrito`);
    mkdirSync(dir, { recursive: true });
    for (const [name, buf] of blobs) writeFileSync(path.join(dir, name), buf);
    return { written: [...blobs.keys()].map((n) => path.posix.join('.claude/skills', entry.id, n)), next: '/ext discover e depois /ext approve <EXT-…> para usar (a Skill passa pelo scan como qualquer outra)' };
  }
  const hooksFile = path.join(root, '.ases', 'hooks.json');
  const decl = existsSync(hooksFile) ? (JSON.parse(readFileSync(hooksFile, 'utf8')) as { schema: string; hooks: { id: string }[] }) : { schema: 'aer-hooks/1', hooks: [] };
  if (decl.schema !== 'aer-hooks/1' || !Array.isArray(decl.hooks)) throw new Error('.ases/hooks.json com formato desconhecido; nada foi gravado');
  const [name, buf] = [...blobs][0]!;
  const rel = path.posix.join('.ases', 'hooks', `${entry.id}${path.extname(name)}`);
  if (decl.hooks.some((h) => h.id === entry.id) || existsSync(path.join(root, rel))) throw new Error(`hook ${entry.id} já existe; nada foi sobrescrito`);
  mkdirSync(path.join(root, '.ases', 'hooks'), { recursive: true });
  writeFileSync(path.join(root, rel), buf);
  decl.hooks.push({ id: entry.id, event: entry.event!, argv: ['node', rel] } as { id: string });
  writeFileSync(hooksFile, `${JSON.stringify(decl, null, 2)}\n`);
  return { written: [rel, '.ases/hooks.json'], next: `o hook entrou PENDENTE: leia ${rel} e rode /hooks aprovar ${entry.id} para ligar` };
}
