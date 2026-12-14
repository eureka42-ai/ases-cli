// Roda DENTRO do VS Code: espera a extensão conectar e confere árvore e barra de status.
const assert = require('node:assert');
const vscode = require('vscode');

exports.run = async () => {
  const ext = vscode.extensions.getExtension('eureka42.ases-vscode');
  assert.ok(ext, 'extensão não carregada');
  await ext.activate();
  await vscode.commands.executeCommand('ases.focus');
  let st;
  for (let i = 0; i < 100; i++) {
    st = await vscode.commands.executeCommand('ases._state');
    if (st.link === 'LIVE' && st.tasks === 2) break;
    await new Promise((r) => setTimeout(r, 200));
  }
  console.log('estado da extensão:', JSON.stringify(st));
  assert.strictEqual(st.link, 'LIVE');
  assert.strictEqual(st.tasks, 2);
  assert.deepStrictEqual(st.phases, ['PHASE-01']);
  assert.match(st.status, /ASES (PLANNED 1 · READY 1|READY 1 · PLANNED 1)/);
  if (process.env.ASES_SHOT) await new Promise((r) => setTimeout(r, Number(process.env.ASES_SHOT)));
};
