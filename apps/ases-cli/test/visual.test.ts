import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, realpathSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { allowRequest, captureVisual, checkTarget, loadPlaywright } from '../src/visual.ts';

// PHASE-44 (EVR-043): rede só local por padrão; capturas com hash; o Playwright vem do projeto, nunca do pacote do AER
describe('visual verification policy', () => {
  it('only local http(s) targets unless the user authorizes the network', () => {
    expect(checkTarget('http://localhost:5173/x', false).origin).toBe('http://localhost:5173');
    expect(checkTarget('http://127.0.0.1:8080/', false).hostname).toBe('127.0.0.1');
    expect(() => checkTarget('https://eureka42.org/', false)).toThrow(/não é local.*--rede/);
    expect(checkTarget('https://eureka42.org/', true).hostname).toBe('eureka42.org');
    expect(() => checkTarget('file:///etc/passwd', true)).toThrow(/só http/);
    expect(() => checkTarget('não é url', false)).toThrow(/inválido/);
    const t = new URL('http://localhost:5173/');
    expect([allowRequest(t, 'http://localhost:5173/app.js', false), allowRequest(t, 'https://cdn.example/x.js', false), allowRequest(t, 'data:image/png;base64,AA', false), allowRequest(t, 'https://cdn.example/x.js', true), allowRequest(t, 'ftp://x/y', true)]).toEqual([true, false, true, true, false]);
  });
});

const pw = loadPlaywright(process.cwd());
const hasBrowser = (() => {
  if (!pw) return false;
  if (existsSync(pw.chromium.executablePath())) return true;
  return ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/google-chrome'].some((p) => existsSync(p));
})();
if (!hasBrowser) console.warn('visual.test: nenhum navegador disponível; captura real pulada (NOT_RUN)');

describe.skipIf(!hasBrowser)('real capture in an isolated browser', () => {
  it('captures each width, blocks a third-party request, reports horizontal overflow, and hashes every file', async () => {
    const html = '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width"><body><h1>Teste AER</h1><div style="width:900px;height:20px;background:#0a7"></div><img src="https://cdn.example.invalid/pixel.png"></body>';
    const server = createServer((_q, r) => r.writeHead(200, { 'content-type': 'text/html' }).end(html));
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const port = (server.address() as AddressInfo).port;
    const root = realpathSync(mkdtempSync(path.join(os.tmpdir(), 'aer-vis-')));
    try {
      const r = await captureVisual(root, { id: 'VIS-0001', url: `http://127.0.0.1:${port}/`, widths: [1280, 390] });
      expect(r.files.map((f) => f.path)).toEqual(['tela-1280.png', 'tela-390.png']);
      for (const f of r.files) expect(createHash('sha256').update(readFileSync(path.join(root, r.dir, f.path))).digest('hex')).toBe(f.sha256);
      expect(r.blocked).toEqual(['https://cdn.example.invalid']);
      expect(r.consoleErrors.join(' ')).toMatch(/largura 390: a página passa \d+px/);
      expect(r.consoleErrors.join(' ')).not.toMatch(/largura 1280/);
      expect(JSON.parse(readFileSync(path.join(root, r.dir, 'manifest.json'), 'utf8'))).toMatchObject({ schema: 'aer-visual/1', network: 'LOCAL_ONLY' });
      await expect(captureVisual(root, { id: 'VIS-0001', url: `http://127.0.0.1:${port}/` })).rejects.toThrow(/já existe/);
    } finally {
      server.close();
    }
  }, 120_000);
});
