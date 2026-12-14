// PHASE-44 (EVR-043, AER-REQ-293, ADR-0024): verificação visual opcional. O Playwright NÃO faz parte do pacote do AER:
// é carregado do projeto (quem usa instala `playwright-core`); o navegador é o Chromium do Playwright ou o Chrome/Edge já
// instalado. Contexto novo e isolado (sem cookies nem perfil do usuário), movimento reduzido, e rede só para a própria
// origem local: qualquer outra origem é bloqueada, a menos que o usuário autorize com --rede.
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';

export const DEFAULT_WIDTHS = [1280, 390];
const LOCAL = new Set(['localhost', '127.0.0.1', '[::1]']);

/** Por padrão só endereços locais (a sua aplicação com dados de teste); http(s) apenas. */
export function checkTarget(raw: string, allowNetwork: boolean): URL {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    throw new Error(`endereço inválido: ${raw}`);
  }
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error(`só http(s): ${u.protocol}`);
  if (!allowNetwork && !LOCAL.has(u.hostname)) throw new Error(`${u.hostname} não é local; para capturar um endereço externo use --rede (você autoriza o acesso à rede)`);
  return u;
}

/** Requisições permitidas: mesma origem do alvo (e data:/blob:); com --rede, qualquer http(s). */
export const allowRequest = (target: URL, req: string, allowNetwork: boolean) => {
  if (req.startsWith('data:') || req.startsWith('blob:')) return true;
  try {
    const u = new URL(req);
    return allowNetwork ? u.protocol === 'http:' || u.protocol === 'https:' : u.origin === target.origin;
  } catch {
    return false;
  }
};

/** O pouco do DOM usado dentro de page.evaluate (roda no navegador, não no Node). */
interface BrowserGlobals { document: { documentElement: { scrollHeight: number; scrollWidth: number; clientWidth: number } }; scrollTo(x: number, y: number): void }
interface Pw { chromium: { launch(o: Record<string, unknown>): Promise<Browser>; executablePath(): string } }
interface Browser { newContext(o: Record<string, unknown>): Promise<Context>; close(): Promise<void> }
interface Context {
  route(p: string, h: (r: { request(): { url(): string }; abort(): Promise<void>; continue(): Promise<void> }) => Promise<void>): Promise<void>;
  newPage(): Promise<Page>;
  tracing: { start(o: Record<string, unknown>): Promise<void>; stop(o: { path: string }): Promise<void> };
  close(): Promise<void>;
}
interface Page {
  goto(url: string, o: Record<string, unknown>): Promise<unknown>;
  evaluate<T>(fn: () => T | Promise<T>): Promise<T>;
  screenshot(o: Record<string, unknown>): Promise<Buffer>;
  on(ev: 'console', fn: (m: { type(): string; text(): string }) => void): void;
}

/** Carrega o playwright-core do projeto (ou de onde o AER foi instalado, em desenvolvimento); nunca baixa nada. */
export function loadPlaywright(projectRoot: string): Pw | undefined {
  for (const base of [path.join(projectRoot, 'package.json'), import.meta.filename]) {
    try {
      return createRequire(base)('playwright-core') as Pw;
    } catch {
      // tenta o próximo
    }
  }
  return undefined;
}

export const PW_MISSING = 'verificação visual precisa do Playwright no projeto: npm i -D playwright-core (usa o Chrome/Edge instalado; ou rode npx playwright-core install chromium)';

export interface VisualResult { id: string; dir: string; files: { path: string; sha256: string; bytes: number }[]; blocked: string[]; consoleErrors: string[] }

export async function captureVisual(projectRoot: string, o: { id: string; url: string; widths?: number[]; trace?: boolean; allowNetwork?: boolean; pw?: Pw }): Promise<VisualResult> {
  const target = checkTarget(o.url, o.allowNetwork ?? false);
  const widths = (o.widths ?? DEFAULT_WIDTHS).filter((w) => Number.isInteger(w) && w >= 320 && w <= 3840);
  if (!widths.length) throw new Error('larguras entre 320 e 3840');
  const pw = o.pw ?? loadPlaywright(projectRoot);
  if (!pw) throw new Error(PW_MISSING);
  const dir = path.join(projectRoot, '.ases', 'visual', o.id);
  if (existsSync(dir)) throw new Error(`${o.id} já existe`);
  // navegador do Playwright se baixado; senão o Chrome ou o Edge do sistema
  const browser = existsSync(pw.chromium.executablePath()) ? await pw.chromium.launch({ headless: true }) : await pw.chromium.launch({ headless: true, channel: 'chrome' }).catch(() => pw.chromium.launch({ headless: true, channel: 'msedge' }));
  const blocked = new Set<string>();
  const consoleErrors: string[] = [];
  const files: VisualResult['files'] = [];
  mkdirSync(dir, { recursive: true });
  const save = (name: string, buf: Buffer) => {
    writeFileSync(path.join(dir, name), buf);
    files.push({ path: name, sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length });
  };
  try {
    for (const [i, width] of widths.entries()) {
      // contexto novo por largura: sem cookies, sem armazenamento, sem perfil do usuário
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce', serviceWorkers: 'block', acceptDownloads: false, ...(width < 600 ? { isMobile: true, hasTouch: true, deviceScaleFactor: 2 } : {}) });
      await ctx.route('**/*', async (r) => {
        if (allowRequest(target, r.request().url(), o.allowNetwork ?? false)) return r.continue();
        blocked.add(new URL(r.request().url()).origin);
        return r.abort();
      });
      if (o.trace && i === 0) await ctx.tracing.start({ screenshots: true, snapshots: true });
      const page = await ctx.newPage();
      page.on('console', (m) => {
        if (m.type() === 'error' && consoleErrors.length < 20) consoleErrors.push(m.text().slice(0, 300));
      });
      await page.goto(target.href, { waitUntil: 'networkidle', timeout: 30_000 });
      // rola até o fim para disparar o que aparece com a rolagem (lazy load, revelação) e volta ao topo
      await page.evaluate(async () => {
        const w = globalThis as unknown as BrowserGlobals;
        for (let y = 0; y < w.document.documentElement.scrollHeight; y += 400) {
          w.scrollTo(0, y);
          await new Promise((res) => setTimeout(res, 30));
        }
        w.scrollTo(0, 0);
      });
      save(`tela-${width}.png`, await page.screenshot({ fullPage: true, animations: 'disabled' }));
      const overflow = await page.evaluate(() => {
        const w = globalThis as unknown as BrowserGlobals;
        // clientWidth = largura do layout; no celular emulado o innerWidth cresce até caber o conteúdo e esconderia o estouro
        return w.document.documentElement.scrollWidth - w.document.documentElement.clientWidth;
      });
      if (overflow > 0) consoleErrors.push(`largura ${width}: a página passa ${overflow}px para o lado (rolagem horizontal)`);
      if (o.trace && i === 0) {
        await ctx.tracing.stop({ path: path.join(dir, 'trace.zip') });
        const buf = readFileSync(path.join(dir, 'trace.zip'));
        files.push({ path: 'trace.zip', sha256: createHash('sha256').update(buf).digest('hex'), bytes: buf.length });
      }
      await ctx.close();
    }
  } finally {
    await browser.close();
  }
  const manifest = { schema: 'aer-visual/1', id: o.id, url: target.href, widths, network: o.allowNetwork ? 'AUTHORIZED' : 'LOCAL_ONLY', blocked: [...blocked], consoleErrors, files };
  writeFileSync(path.join(dir, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
  return { id: o.id, dir: path.relative(projectRoot, dir), files, blocked: [...blocked], consoleErrors };
}
