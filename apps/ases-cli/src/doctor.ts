// PHASE-31 (EVR-005, AER-REQ-255): diagnóstico por IA, sem prompt, sem custo. Uma linha diz se dá para usar e, se não,
// o que fazer. Login: só os clientes com comando oficial de status (claude, codex, cursor) têm resposta; nos ACP ele é
// conferido ao abrir a sessão, então fica UNKNOWN — nunca promovido por suposição.
import type { ProviderProbeResult } from '@aer/provider-sdk';

export interface DoctorRow {
  id: string;
  availability: string;
  version: string | null;
  contract: string;
  auth: 'AUTHENTICATED' | 'NOT_AUTHENTICATED' | 'UNKNOWN' | 'N/A';
  protocol: string;
  permissions: string;
  action: string | null;
  evidence: string[];
}

const ACP = new Set(['kimi', 'opencode', 'google', 'grok', 'muse']);
const STATUS_CMD = new Set(['claude', 'codex', 'cursor']);
const PROTOCOL: Record<string, string> = {
  simulator: 'local (sem IA)', claude: 'claude -p stream-json', codex: 'codex exec --json', cursor: 'cursor-agent -p stream-json',
};
const PERMISSIONS: Record<string, string> = {
  simulator: '—', claude: 'flags fixas do AER, sem shell', codex: 'sandbox do codex (shell só dentro dele)',
  cursor: 'sandbox + regra deny do AER, sem shell',
};
const LOGIN: Record<string, string> = {
  claude: 'rode `claude` e faça o login', codex: 'rode `codex login`', cursor: 'rode `cursor-agent login`', kimi: 'rode `kimi login`',
  opencode: 'rode `opencode auth login`', google: 'rode `agy` e entre com a conta Google', grok: 'rode `grok login`', muse: 'rode `muse login` (ou defina META_API_KEY)',
};

export function doctorRow(p: Pick<ProviderProbeResult, 'providerId' | 'availability' | 'version' | 'contractStatus' | 'evidence'>): DoctorRow {
  const id = p.providerId;
  const acp = ACP.has(id);
  const auth: DoctorRow['auth'] = id === 'simulator' ? 'N/A'
    : p.availability === 'NOT_AUTHENTICATED' ? 'NOT_AUTHENTICATED'
    : p.availability === 'READY' && STATUS_CMD.has(id) ? 'AUTHENTICATED' : 'UNKNOWN';
  const range = /outside \[([^)]*)\)/.exec(p.evidence.join(' '))?.[1];
  const action = p.availability === 'NOT_INSTALLED' ? `instale a CLI oficial (\`ases\` mostra como no primeiro uso)`
    : p.availability === 'UNSUPPORTED_VERSION' ? `a versão ${p.version ?? '?'} não foi testada pelo AER${range ? ` (faixa testada: ${range})` : ''}: atualize o AER (\`ases update\`) ou use uma versão da faixa`
    : p.availability === 'NOT_AUTHENTICATED' ? LOGIN[id] ?? 'faça o login na CLI da IA'
    : p.availability === 'UNKNOWN' ? `o \`--version\` falhou: reinstale a CLI`
    : auth === 'UNKNOWN' && id !== 'simulator' ? `login conferido ao abrir a sessão; se faltar: ${LOGIN[id] ?? 'faça o login'}`
    : null;
  return {
    id, availability: p.availability, version: p.version ?? null, contract: p.contractStatus, auth,
    protocol: acp ? 'ACP v1 (stdio)' : PROTOCOL[id] ?? '?',
    permissions: acp ? 'AER decide cada pedido, sem shell, só a pasta da tarefa' : PERMISSIONS[id] ?? '?',
    action, evidence: p.evidence,
  };
}

export const doctorLine = (r: DoctorRow) =>
  `  ${r.id.padEnd(10)} ${r.availability.padEnd(20)} ${(r.version ?? '-').padEnd(11)} ${r.contract.padEnd(10)} login ${r.auth.padEnd(17)} ${r.protocol}${r.action ? `\n  ${''.padEnd(10)} → ${r.action}` : ''}`;
