import { mkdtempSync, rmSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { KEYS, UiContext, renderForTest, type Ui } from '@aer/tui-shared';
import { notifyEnabled, setNotify, setViewMode, viewMode } from '@aer/project-store';
import { DiffViewer, parseUnifiedDiff } from '../src/diff-view.tsx';
import { notifyCommand } from '../src/notify.ts';

// PHASE-32 (EVO-02 segunda rodada): diff navegável, modos de exibição e notificação opcional
const DIFF = `diff --git a/src/a.ts b/src/a.ts
index 1..2 100644
--- a/src/a.ts
+++ b/src/a.ts
@@ -1,2 +1,2 @@
-const a = 1;
+const a = 2;
 export { a };
@@ -10,1 +10,2 @@
 // fim
+// novo
diff --git a/img.png b/img.png
Binary files a/img.png and b/img.png differ
`;
const ui: Ui = { color: false, unicode: true, theme: 'green' };
const txt = (r: { lastFrame(): string }) => r.lastFrame();
const home = mkdtempSync(path.join(os.tmpdir(), 'aer-evo02-'));
afterAll(() => rmSync(home, { recursive: true, force: true }));

describe('navigable diff (EVR-012)', () => {
  it('parses files, hunks and +/- counts; binaries are marked', () => {
    const f = parseUnifiedDiff(DIFF);
    expect(f.map((x) => [x.path, x.added, x.removed, x.hunks.length, x.binary])).toEqual([['src/a.ts', 2, 1, 2, false], ['img.png', 0, 0, 0, true]]);
  });

  it('↑↓ chooses the file, → and ← move between hunks, Esc closes; pending actions are shown', async () => {
    let closed = false;
    const r = await renderForTest(<UiContext.Provider value={ui}><DiffViewer title="TAR-0001 ATT-0001" files={parseUnifiedDiff(DIFF)} pending="pendente: /aceitar TAR-0001" onClose={() => { closed = true; }} /></UiContext.Provider>, 100, 30);
    expect(txt(r)).toContain('› src/a.ts  +2 −1  2 trecho(s)');
    expect(txt(r)).toContain('trecho 1/2');
    expect(txt(r)).toContain('+const a = 2;');
    expect(txt(r)).toContain('pendente: /aceitar TAR-0001');
    await r.press('\u001b[C'); // →
    expect(txt(r)).toContain('trecho 2/2');
    expect(txt(r)).toContain('+// novo');
    await r.press(KEYS.down);
    expect(txt(r)).toContain('› img.png  (binário)');
    await r.press(KEYS.esc);
    expect(closed).toBe(true);
    r.unmount();
  });
});

describe('view modes and opt-in notifications (EVR-011)', () => {
  it('view mode is personal and defaults to normal; notifications default to off', () => {
    const g = path.join(home, 'config.json');
    expect(viewMode(g)).toBe('normal');
    setViewMode('compacto', g);
    expect(viewMode(g)).toBe('compacto');
    expect(notifyEnabled(g)).toBe(false);
    setNotify(true, g);
    expect(notifyEnabled(g)).toBe(true);
  });

  it('notifier argv per OS, fixed text only, no shell; Windows has none', () => {
    expect(notifyCommand('darwin', 'A IA principal respondeu')).toEqual(['osascript', ['-e', 'display notification "A IA principal respondeu" with title "ASES"']]);
    expect(notifyCommand('linux', 'x')).toEqual(['notify-send', ['ASES', 'x']]);
    expect(notifyCommand('win32', 'x')).toBeUndefined();
  });
});
