// PHASE-36 (EVO-02 r2, EVR-011): notificação nativa OPCIONAL (/config notificacoes on). Só textos fixos, sem nada do
// projeto (nome de arquivo, conteúdo, mensagem da IA): a notificação aparece na tela de bloqueio e em espelhamentos.
import { execFile } from 'node:child_process';
import { notifyEnabled } from '@aer/project-store';

export const NOTICES = { planDone: 'Plano concluído: veja o resumo no ases', replyReady: 'A IA principal respondeu' } as const;

/** argv do notificador do sistema (sem shell); undefined onde não há suporte. */
export function notifyCommand(platform: NodeJS.Platform, text: string): [string, string[]] | undefined {
  if (platform === 'darwin') return ['osascript', ['-e', `display notification ${JSON.stringify(text)} with title "ASES"`]];
  if (platform === 'linux') return ['notify-send', ['ASES', text]];
  return undefined; // Windows: sem notificador nativo sem dependência; o aviso continua na TUI
}

export function notify(key: keyof typeof NOTICES, platform: NodeJS.Platform = process.platform): void {
  if (!notifyEnabled()) return;
  const cmd = notifyCommand(platform, NOTICES[key]);
  if (cmd) execFile(cmd[0], cmd[1], { timeout: 5000, windowsHide: true }, () => undefined); // falha não importa
}
