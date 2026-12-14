import { describe, expect, it } from 'vitest';
import { doctorLine, doctorRow } from '../src/doctor.ts';

// PHASE-31 (EVR-005): login só é afirmado com comando oficial de status; ACP fica UNKNOWN, nunca promovido por suposição
describe('doctor rows (EVR-005)', () => {
  const p = (providerId: string, availability: string, extra: Record<string, unknown> = {}) =>
    doctorRow({ providerId, availability, version: '1.0.0', contractStatus: 'UNVERIFIED', evidence: [], ...extra } as never);

  it('login: AUTHENTICATED only for clients with a status command; ACP stays UNKNOWN with the login hint', () => {
    expect(p('codex', 'READY')).toMatchObject({ auth: 'AUTHENTICATED', action: null, protocol: 'codex exec --json' });
    expect(p('grok', 'READY')).toMatchObject({ auth: 'UNKNOWN', protocol: 'ACP v1 (stdio)', action: expect.stringContaining('grok login') });
    expect(p('claude', 'NOT_AUTHENTICATED')).toMatchObject({ auth: 'NOT_AUTHENTICATED', action: expect.stringContaining('claude') });
    expect(p('simulator', 'READY')).toMatchObject({ auth: 'N/A', action: null });
  });

  it('actionable messages: missing CLI, untested version with the tested range, broken --version', () => {
    expect(p('muse', 'NOT_INSTALLED').action).toMatch(/instale/);
    expect(p('muse', 'UNSUPPORTED_VERSION', { version: '1.5.2', evidence: ['version 1.5.2 outside [1.4.28, 1.5.0)'] }).action).toMatch(/1\.5\.2 não foi testada.*1\.4\.28, 1\.5\.0/);
    expect(p('kimi', 'UNKNOWN').action).toMatch(/reinstale/);
    expect(doctorLine(p('grok', 'READY'))).toMatch(/grok\s+READY.*login UNKNOWN.*ACP v1[\s\S]*→ .*grok login/);
  });
});
