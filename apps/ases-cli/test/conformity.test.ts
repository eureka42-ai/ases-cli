import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ProjectStore } from '@aer/persistence';
import { countCritical } from '@aer/scheduler';
import { conformity } from '../src/conformity.ts';
import { tempRepo } from '../../../packages/git-bridge/test/helpers.ts';

// PHASE-37 (EVO-06): o runtime detecta alegação sem execução, evidência alterada, commit sumido e requisito órfão
const sha = (s: string) => createHash('sha256').update(s).digest('hex');
const walk = (s: ProjectStore, id: string, to: string[]) => {
  for (const st of to) s.transitionTask(id, st as never, s.getTask(id)!.version, 'teste');
};

describe('conformity (EVR-025/026/028)', () => {
  it('PASS only with runtime test or human evidence; a completed task with only a report is UNKNOWN; tampering and missing commits FAIL; orphans listed', async () => {
    const root = await tempRepo();
    const s = ProjectStore.open(':memory:', { id: 'prj_conformity01', name: 'c' });
    const ph = s.createPhase('F');
    const lease = (id: string) => {
      walk(s, id, ['READY']);
      const l = s.reserveTask(id, { ownerId: 't', ttlMs: 60_000, explanation: 't' });
      s.startAttempt(id, l.fencingToken, { providerId: 'simulator' });
    };
    const done = (id: string) => walk(s, id, ['RUNNING', 'VERIFYING', 'REVIEW', 'APPROVED', 'MERGING', 'COMPLETED']);
    // A: teste do runtime passou → PASS
    const a = s.createTask({ phaseId: ph, title: 'A', reqs: ['AER-REQ-901'] });
    lease(a);
    s.recordTestRun(a, { command: 'npm test', exitCode: 0, total: 1, passed: 1, failed: 0, skipped: 0, environment: 'x', startedAt: new Date().toISOString(), endedAt: new Date().toISOString() } as never);
    done(a);
    // B: só um relatório (a IA "disse" que testou) → UNKNOWN, nunca PASS
    const b = s.createTask({ phaseId: ph, title: 'B', reqs: ['AER-REQ-902'] });
    lease(b);
    mkdirSync(path.join(root, '.ases', 'handoffs'), { recursive: true });
    writeFileSync(path.join(root, '.ases', 'handoffs', 'b.md'), 'a IA afirma: testes passaram');
    s.recordArtifact(b, { kind: 'REPORT', relativePath: '.ases/handoffs/b.md', sha256: sha('a IA afirma: testes passaram') });
    done(b);
    // C: registro imutável em .ases/ ALTERADO depois de registrado → FAIL (adulteração)
    const c = s.createTask({ phaseId: ph, title: 'C', reqs: ['AER-REQ-903'] });
    lease(c);
    mkdirSync(path.join(root, '.ases', 'evidence'), { recursive: true });
    writeFileSync(path.join(root, '.ases', 'evidence', 'c.txt'), 'prova original');
    s.recordArtifact(c, { kind: 'EVIDENCE', relativePath: '.ases/evidence/c.txt', sha256: sha('prova original') });
    done(c);
    writeFileSync(path.join(root, '.ases', 'evidence', 'c.txt'), 'prova forjada');
    // E: arquivo vivo do projeto usado como evidência e que mudou depois → DESATUALIZADA (não é prova, não é FAIL)
    const e = s.createTask({ phaseId: ph, title: 'E', reqs: ['AER-REQ-905'] });
    lease(e);
    writeFileSync(path.join(root, 'teste.spec.ts'), 'v1');
    s.recordArtifact(e, { kind: 'EVIDENCE', relativePath: 'teste.spec.ts', sha256: sha('v1') });
    done(e);
    writeFileSync(path.join(root, 'teste.spec.ts'), 'v2');
    // D: commit integrado que não existe no repositório → FAIL
    const d = s.createTask({ phaseId: ph, title: 'D', reqs: ['AER-REQ-904'] });
    s.appendEvent({ eventType: 'TaskMerged', taskId: d, phaseId: ph, payload: { branch: 'x', target: 'main', commit: 'f'.repeat(40) } });
    // órfãos: requisito do projeto sem tarefa; tarefa sem requisito
    // a tarefa sem requisito só existe antes de o projeto adotar a matriz ASES (depois o store exige --reqs)
    const orphanTask = s.createTask({ phaseId: ph, title: 'sem requisito' });
    s.createDomainRequirement({ title: 'Órfão', acceptance: 'algo verificável', priority: 'HIGH', origin: 'DEC-0001' });
    const r = conformity(s, root);
    const st = (id: string) => r.rows.find((x) => x.id === id)!;
    expect(st('AER-REQ-901')).toMatchObject({ status: 'PASS', reason: 'concluído com teste do runtime' });
    expect(st('AER-REQ-902').status).toBe('UNKNOWN');
    expect(st("AER-REQ-902").reason).toMatch(/sem prova válida do runtime nem evidência humana/);
    expect(st('AER-REQ-903')).toMatchObject({ status: 'FAIL' });
    expect(st('AER-REQ-903').reason).toMatch(/evidência alterada/);
    expect(st('AER-REQ-905')).toMatchObject({ status: 'UNKNOWN' });
    expect(st('AER-REQ-905').reason).toMatch(/evidência desatualizada: teste\.spec\.ts/);
    expect(r.stale.map((x) => x.path)).toEqual(['teste.spec.ts']);
    expect(st('AER-REQ-904')).toMatchObject({ status: 'FAIL' });
    expect(st('AER-REQ-904').reason).toMatch(/não existe mais no histórico/);
    expect(r.rows.find((x) => x.title === 'Órfão')).toMatchObject({ status: 'UNKNOWN', reason: 'nenhuma tarefa ligada a este requisito' });
    expect(r.orphanTasks).toContain(orphanTask);
    expect(r.tampered.map((x) => x.path)).toEqual(['.ases/evidence/c.txt']);
    expect(r.totals.PASS).toBe(1);
    execFileSync('git', ['status'], { cwd: root });
  });

  it('critical findings are counted from the classified review lines', () => {
    expect(countCritical('REPROVADO\nCRÍTICO: senha em log (src/a.ts)\nALTO: x\ncritico: sem acento também\nBAIXO: y')).toBe(2);
    expect(countCritical('APROVADO\nnada crítico aqui')).toBe(0);
  });
});
