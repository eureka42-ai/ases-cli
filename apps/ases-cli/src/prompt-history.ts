// PHASE-32 (EVO-02, EVR-010/011, AER-REQ-260/261): histórico do prompt e fila de mensagens que sobrevivem ao fechar o
// ases. Ficam em .ases/runtime/ (privado desta máquina, fora do git e do /sincronizar); não são histórico do projeto.
import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';

const HISTORY_MAX = 500;
const file = (root: string, name: string) => path.join(root, '.ases', 'runtime', name);

function readList(f: string): string[] {
  try {
    const v = JSON.parse(readFileSync(f, 'utf8')) as unknown;
    return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeList(f: string, list: readonly string[]): void {
  mkdirSync(path.dirname(f), { recursive: true });
  const tmp = `${f}.${process.pid}.tmp`;
  writeFileSync(tmp, JSON.stringify(list), { mode: 0o600 });
  renameSync(tmp, f); // troca atômica: um ases fechado no meio nunca deixa o arquivo pela metade
}

export const loadHistory = (root: string) => readList(file(root, 'prompt-history.json')).slice(-HISTORY_MAX);
export const saveHistory = (root: string, list: readonly string[]) => writeList(file(root, 'prompt-history.json'), list.slice(-HISTORY_MAX));

/** Ctrl+R: a entrada mais recente ANTES de `from` que contém `term` (sem diferenciar maiúsculas); -1 se não houver. */
export function searchBack(history: readonly string[], term: string, from = history.length): number {
  const q = term.toLowerCase();
  for (let i = Math.min(from, history.length) - 1; i >= 0; i--) if (history[i]!.toLowerCase().includes(q)) return i;
  return -1;
}

/** Fila: mensagens enviadas que ainda não começaram a ser respondidas. */
export const loadQueue = (root: string) => readList(file(root, 'chat-queue.json'));
export function saveQueue(root: string, list: readonly string[]): void {
  if (list.length) writeList(file(root, 'chat-queue.json'), list);
  else rmSync(file(root, 'chat-queue.json'), { force: true });
}
