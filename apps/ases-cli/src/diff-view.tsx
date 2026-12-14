import { Box, Text, useInput } from 'ink';
import { useState, type ReactElement } from 'react';
import { useUi } from '@aer/tui-shared';

// PHASE-36 (EVO-02 r2, EVR-012, AER-REQ-262): diff navegável por arquivo e por trecho, só leitura. As ações (aceitar,
// refazer) continuam sendo comandos explícitos; a tela só mostra quais estão pendentes.

export interface DiffHunk { header: string; lines: string[] }
export interface DiffFile { path: string; added: number; removed: number; binary: boolean; hunks: DiffHunk[] }

/** Diff unificado do git → arquivos e trechos (hunks), com a contagem de linhas + e −. */
export function parseUnifiedDiff(text: string): DiffFile[] {
  const files: DiffFile[] = [];
  let f: DiffFile | undefined;
  let h: DiffHunk | undefined;
  for (const line of text.split('\n')) {
    const start = /^diff --git a\/(.+?) b\/(.+)$/.exec(line);
    if (start) {
      f = { path: start[2]!, added: 0, removed: 0, binary: false, hunks: [] };
      files.push(f);
      h = undefined;
      continue;
    }
    if (!f) continue;
    if (/^Binary files /.test(line)) f.binary = true;
    else if (line.startsWith('@@')) {
      h = { header: line, lines: [] };
      f.hunks.push(h);
    } else if (h && !line.startsWith('\\ No newline')) {
      h.lines.push(line);
      if (line.startsWith('+')) f.added++;
      else if (line.startsWith('-')) f.removed++;
    }
  }
  return files;
}

export function DiffViewer({ title, files, pending, onClose, height = 18 }: { title: string; files: DiffFile[]; pending: string; onClose: () => void; height?: number }): ReactElement {
  const ui = useUi();
  const [sel, setSel] = useState(0);
  const [hunk, setHunk] = useState(0);
  const file = files[sel];
  const hunks = file?.hunks ?? [];
  const cur = hunks[Math.min(hunk, Math.max(0, hunks.length - 1))];

  useInput((ch, key) => {
    if (key.escape || ch === 'q') return onClose();
    if (key.upArrow) {
      setHunk(0);
      return setSel((i) => Math.max(0, i - 1));
    }
    if (key.downArrow) {
      setHunk(0);
      return setSel((i) => Math.min(files.length - 1, i + 1));
    }
    if (key.rightArrow || ch === 'n') return setHunk((i) => Math.min(hunks.length - 1, i + 1));
    if (key.leftArrow || ch === 'p') return setHunk((i) => Math.max(0, i - 1));
  });

  const color = (l: string) => (!ui.color ? undefined : l.startsWith('+') ? 'green' : l.startsWith('-') ? 'red' : undefined);
  const listRows = Math.min(files.length, 6);
  const fStart = Math.max(0, Math.min(sel - Math.floor(listRows / 2), files.length - listRows));
  return (
    <Box flexDirection="column" borderStyle={ui.unicode ? 'round' : 'classic'} paddingX={1}>
      <Text bold>{title}</Text>
      {files.length === 0 ? <Text>(sem alterações)</Text> : null}
      {files.slice(fStart, fStart + listRows).map((f, k) => {
        const i = fStart + k;
        return <Text key={f.path} inverse={ui.color && i === sel} wrap="truncate-end">{`${i === sel ? (ui.unicode ? '›' : '>') : ' '} ${f.path}  ${f.binary ? '(binário)' : `+${f.added} −${f.removed}`}  ${f.hunks.length} trecho(s)`}</Text>;
      })}
      {cur ? <Text dimColor={ui.color}>{`trecho ${Math.min(hunk, hunks.length - 1) + 1}/${hunks.length}  ${cur.header}`}</Text> : null}
      {cur?.lines.slice(0, height).map((l, i) => {
        const c = color(l);
        return <Text key={i} {...(c ? { color: c } : {})} wrap="truncate-end">{l || ' '}</Text>;
      })}
      {cur && cur.lines.length > height ? <Text dimColor={ui.color}>{`… mais ${cur.lines.length - height} linha(s) neste trecho`}</Text> : null}
      <Text dimColor={ui.color}>{`↑↓ arquivo · ←→ ou n/p trecho · Esc fecha · ${pending}`}</Text>
    </Box>
  );
}
