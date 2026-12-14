// Teste de fumaça no VS Code de verdade (o instalado, sem baixar outro): abre um projeto do ASES com o engine rodando
// e confere o que a extensão mostra. Opt-in: node test/run.mjs (precisa do AER compilado na raiz: npm run build).
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runTests } from '@vscode/test-electron';

const here = path.dirname(fileURLToPath(import.meta.url));
const ext = path.resolve(here, '..');
const repo = path.resolve(ext, '..', '..');
const bin = (n) => (n === 'ases-cli' ? path.join(repo, 'apps', 'ases-cli', 'bin', 'ases.js') : path.join(repo, 'apps', n, 'bin', `${n}.js`));
const exe = process.env.VSCODE_PATH ?? ['/Applications/Visual Studio Code.app/Contents/MacOS/Electron', '/Applications/Visual Studio Code.app/Contents/MacOS/Code', '/usr/share/code/code', 'C:/Program Files/Microsoft VS Code/Code.exe'].find(existsSync);
if (!exe) {
  console.log('NOT_RUN: VS Code não encontrado (defina VSCODE_PATH)');
  process.exit(0);
}
const dir = mkdtempSync(path.join(os.tmpdir(), 'ases vscode '));
const cfg = mkdtempSync(path.join(os.tmpdir(), 'ases-cfg-'));
const env = { ...process.env, XDG_CONFIG_HOME: cfg, APPDATA: cfg, AER_LANG: 'pt', CI: '1' };
spawnSync(process.execPath, [bin('ases-cli'), 'init', '--name', 'painel'], { cwd: dir, env, stdio: 'inherit' });
const ases = spawn(process.execPath, [bin('ases-cli'), '--no-tui', '--no-banner', '--no-color'], { cwd: dir, env, stdio: ['pipe', 'pipe', 'inherit'] });
await new Promise((ok) => ases.stdout.on('data', (d) => String(d).includes('engine ready') && ok()));
ases.stdin.write('/phase new Painel do VS Code\n/task new PHASE-01 Primeira tarefa\n/task new PHASE-01 Segunda tarefa\n/task move TAR-0001 READY teste\n');
// a extensão chama `ases-tar` pelo PATH: um atalho para o bin compilado
const shim = mkdtempSync(path.join(os.tmpdir(), 'ases-bin-'));
const fs = await import('node:fs');
fs.writeFileSync(path.join(shim, 'ases-tar'), `#!/bin/sh\nexec "${process.execPath}" "${bin('ases-tar')}" "$@"\n`, { mode: 0o755 });
let code = 1;
try {
  code = await runTests({
    vscodeExecutablePath: exe,
    extensionDevelopmentPath: ext,
    extensionTestsPath: path.join(here, 'suite.cjs'),
    launchArgs: [dir, '--disable-extensions', '--skip-welcome', '--skip-release-notes', `--user-data-dir=${mkdtempSync(path.join(os.tmpdir(), 'vsc-ud-'))}`],
    extensionTestsEnv: { ...env, PATH: `${shim}${path.delimiter}${process.env.PATH}`, ASES_SHOT: process.env.ASES_SHOT ?? '' },
  });
} catch (e) {
  console.error('falhou:', e);
} finally {
  ases.stdin.write('/exit\n');
  await new Promise((ok) => ases.on('exit', ok));
  for (const d of [dir, cfg, shim]) rmSync(d, { recursive: true, force: true });
}
process.exit(code);
