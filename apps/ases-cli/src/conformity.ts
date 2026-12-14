// PHASE-37 (EVO-06, EVR-025/026/028, AER-REQ-275/276/278): rastreabilidade requisito → tarefa → commit → teste →
// revisão → evidência → aceite, com estado verificável. Só conta como prova o que o RUNTIME registrou (teste rodado pelo
// AER, merge) ou a evidência que uma PESSOA registrou (/evidence add); o que a IA diz sobre si nunca é prova.
// Hash confere integridade do artefato desde o registro; não prova que o conteúdo é verdadeiro.
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import type { ProjectStore } from '@aer/persistence';

export type ConformityStatus = 'PASS' | 'FAIL' | 'BLOCKED' | 'UNKNOWN';

/** `living`: arquivo do projeto (muda com o código) — divergência = DESATUALIZADA; fora disso (.ases/) = registro imutável — divergência = ADULTERADA */
export interface EvidenceCheck { taskId: string; path: string; source: 'runtime' | 'human'; intact: boolean; living: boolean }
export interface RequirementRow {
  id: string; title: string; status: ConformityStatus; reason: string;
  tasks: { id: string; state: string }[];
  commits: { taskId: string; commit: string; present: boolean }[];
  tests: { taskId: string; exitCode: number }[];
  evidence: EvidenceCheck[];
}
export interface ConformityReport {
  rows: RequirementRow[];
  orphanTasks: string[];
  tampered: EvidenceCheck[];
  stale: EvidenceCheck[];
  missingCommits: { taskId: string; commit: string }[];
  totals: Record<ConformityStatus, number>;
}

const commitExists = (root: string, c: string) => {
  try {
    execFileSync('git', ['cat-file', '-e', `${c}^{commit}`], { cwd: root, stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
};

export function conformity(store: ProjectStore, root: string): ConformityReport {
  const tasks = store.listTasks().filter((t) => t.state !== 'CANCELLED');
  const events = store.eventsSince(0, 1_000_000);
  const merged = new Map<string, string[]>();
  const lastReview = new Map<string, Record<string, unknown>>();
  const riskAccepted = new Set<string>();
  for (const e of events) {
    if (!e.taskId) continue;
    if (e.eventType === 'TaskMerged') merged.set(e.taskId, [...(merged.get(e.taskId) ?? []), String(e.payload.commit)]);
    else if (e.eventType === 'TaskReviewRequested') lastReview.set(e.taskId, e.payload);
    else if (e.eventType === 'RiskAccepted') riskAccepted.add(e.taskId);
  }
  const evidenceOf = (taskId: string): EvidenceCheck[] => store.listArtifacts(taskId).flatMap((a) => {
    if (a.kind !== 'EVIDENCE' && a.kind !== 'LOG') return [];
    const abs = path.join(root, a.relativePath);
    const intact = existsSync(abs) && createHash('sha256').update(readFileSync(abs)).digest('hex') === a.sha256;
    return [{ taskId, path: a.relativePath, source: a.kind === 'LOG' ? 'runtime' as const : 'human' as const, intact, living: !a.relativePath.startsWith('.ases/') }];
  });
  const reqIds = new Set<string>([...store.listRequirements('DOMAIN').map((r) => r.id), ...tasks.flatMap((t) => t.reqs)]);
  const rows: RequirementRow[] = [...reqIds].sort().map((id) => {
    const r = store.getRequirement(id);
    const ts = tasks.filter((t) => t.reqs.includes(id));
    const commits = ts.flatMap((t) => (merged.get(t.id) ?? []).map((c) => ({ taskId: t.id, commit: c, present: commitExists(root, c) })));
    const tests = ts.flatMap((t) => {
      const last = store.listTestRuns(t.id).at(-1);
      return last ? [{ taskId: t.id, exitCode: last.exitCode }] : [];
    });
    const evidence = ts.flatMap((t) => evidenceOf(t.id));
    const row = { id, title: r?.title ?? '(fora da matriz do projeto)', tasks: ts.map((t) => ({ id: t.id, state: t.state })), commits, tests, evidence };
    const status = ((): [ConformityStatus, string] => {
      if (!ts.length) return ['UNKNOWN', 'nenhuma tarefa ligada a este requisito'];
      const tamp = evidence.filter((e) => !e.intact && !e.living);
      if (tamp.length) return ['FAIL', `evidência alterada ou ausente depois do registro: ${tamp.map((e) => e.path).join(', ')}`];
      const gone = commits.filter((c) => !c.present);
      if (gone.length) return ['FAIL', `commit integrado não existe mais no histórico: ${gone.map((c) => c.commit.slice(0, 12)).join(', ')}`];
      const stuck = ts.filter((t) => ['BLOCKED', 'FAILED', 'CONFLICT'].includes(t.state));
      if (stuck.length) return ['BLOCKED', `tarefa(s) ${stuck.map((t) => `${t.id} ${t.state}`).join(', ')}`];
      const failing = tests.filter((x) => x.exitCode !== 0);
      if (failing.length) return ['FAIL', `último teste falhou em ${failing.map((x) => x.taskId).join(', ')}`];
      const critical = ts.filter((t) => {
        const rv = lastReview.get(t.id);
        return rv && (rv.verdict === 'REJECTED' || Number(rv.critical) > 0) && !riskAccepted.has(t.id);
      });
      if (critical.length) return ['BLOCKED', `revisão reprovada ou achado crítico sem decisão: ${critical.map((t) => t.id).join(', ')}`];
      if (ts.every((t) => t.state === 'COMPLETED')) {
        // evidência desatualizada (arquivo vivo que mudou) não prova mais nada
        const proved = ts.filter((t) => tests.some((x) => x.taskId === t.id && x.exitCode === 0) || evidence.some((e) => e.taskId === t.id && e.source === 'human' && e.intact));
        if (proved.length === ts.length) {
          const human = ts.filter((t) => !tests.some((x) => x.taskId === t.id && x.exitCode === 0)).map((t) => t.id);
          return ['PASS', human.length ? `concluído; prova humana (sem teste do runtime) em ${human.join(', ')}` : 'concluído com teste do runtime'];
        }
        const staleHere = evidence.filter((e) => !e.intact && e.living).map((e) => e.path);
        return ['UNKNOWN', `concluído sem prova válida do runtime nem evidência humana em ${ts.filter((t) => !proved.includes(t)).map((t) => t.id).join(', ')}${staleHere.length ? ` (evidência desatualizada: ${[...new Set(staleHere)].join(', ')})` : ''}`];
      }
      return ['UNKNOWN', 'em andamento'];
    })();
    return { ...row, status: status[0], reason: status[1] };
  });
  const all = rows.flatMap((r) => r.evidence);
  const seen = new Set<string>();
  const tampered = all.filter((e) => !e.intact && !e.living && !seen.has(e.path) && seen.add(e.path));
  const seenStale = new Set<string>();
  const stale = all.filter((e) => !e.intact && e.living && !seenStale.has(e.path) && seenStale.add(e.path));
  const totals = { PASS: 0, FAIL: 0, BLOCKED: 0, UNKNOWN: 0 } as Record<ConformityStatus, number>;
  for (const r of rows) totals[r.status]++;
  return {
    rows, tampered, stale, totals,
    orphanTasks: tasks.filter((t) => !t.reqs.length && t.state !== 'COMPLETED').map((t) => t.id),
    missingCommits: rows.flatMap((r) => r.commits.filter((c) => !c.present).map(({ taskId, commit }) => ({ taskId, commit }))),
  };
}

export function conformityMarkdown(r: ConformityReport, when: string): string {
  return [
    `# Conformidade e rastreabilidade (${when})`,
    '',
    `PASS ${r.totals.PASS} · FAIL ${r.totals.FAIL} · BLOCKED ${r.totals.BLOCKED} · UNKNOWN ${r.totals.UNKNOWN}`,
    '',
    'Só conta como prova o teste rodado pelo AER ou a evidência registrada por uma pessoa; o que a IA afirma não é prova. O hash confere que o artefato não mudou desde o registro, não que o conteúdo é verdadeiro.',
    '',
    '| Requisito | Estado | Motivo | Tarefas | Commits | Testes | Evidências |',
    '|---|---|---|---|---|---|---|',
    ...r.rows.map((x) => `| ${x.id} ${x.title.replace(/\|/g, '/')} | **${x.status}** | ${x.reason.replace(/\|/g, '/')} | ${x.tasks.map((t) => `${t.id} ${t.state}`).join(', ') || '—'} | ${x.commits.map((c) => `${c.commit.slice(0, 12)}${c.present ? '' : ' (sumiu)'}`).join(', ') || '—'} | ${x.tests.map((t) => `${t.taskId}: exit ${t.exitCode}`).join(', ') || '—'} | ${x.evidence.map((e) => `${e.path} (${e.source}${e.intact ? '' : e.living ? ', DESATUALIZADA' : ', ADULTERADA'})`).join(', ') || '—'} |`),
    '',
    r.orphanTasks.length ? `**Tarefas sem requisito:** ${r.orphanTasks.join(', ')}` : '**Tarefas sem requisito:** nenhuma',
    r.tampered.length ? `**Registros adulterados (em .ases/):** ${r.tampered.map((e) => e.path).join(', ')}` : '**Registros adulterados (em .ases/):** nenhum',
    r.stale.length ? `**Evidências desatualizadas (arquivos do projeto que mudaram desde o registro; não contam como prova):** ${r.stale.map((e) => e.path).join(', ')}` : '**Evidências desatualizadas:** nenhuma',
    '',
  ].join('\n');
}
