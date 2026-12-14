import { z } from 'zod';
import { PHASE_STATES, TASK_STATES } from './states.ts';

// §6.5 + PhaseUpdated (transição de fase registrada pelo bootstrap e pelo store).
export const EVENT_TYPES = [
  'ProjectInitialized', 'PhaseCreated', 'PhaseUpdated', 'PhaseStarted', 'PhaseCompleted',
  'TaskCreated', 'TaskUpdated', 'TaskDependencyAdded', 'TaskReady', 'TaskReserved', 'TaskStarted', 'TaskPaused', 'TaskResumed', 'TaskBlocked',
  'TaskFailed', 'TaskReviewRequested', 'TaskReviewApproved', 'TaskReworkRequested', 'TaskMergeStarted', 'TaskMerged',
  'TaskCompleted', 'TaskCancelled', 'AttemptStarted', 'AttemptExited', 'ProviderDetected', 'ProviderUnavailable',
  'ProviderOutputChunk', 'ProviderToolCallObserved', 'ProviderToolResultObserved', 'ProviderUsageObserved',
  'ApprovalRequested', 'ApprovalGranted', 'ApprovalDenied', 'ExtensionDiscovered', 'ExtensionScanned', 'ExtensionInstalled',
  'TestRunStarted', 'TestRunCompleted', 'GitCheckpointCreated', 'HandoffCreated', 'RecoveryStarted', 'RecoveryCompleted',
  'SecurityViolationBlocked', 'AuditExported', 'LegacyImported',
  // PHASE-09: metodologia ASES-300/500
  'MethodologySourceImported', 'RequirementCreated', 'RequirementUpdated', 'DecisionRecorded', 'ChangeRecorded',
  // PHASE-18: chat com a IA principal e planos
  'ConversationStarted', 'ChatMessageAdded', 'MainProviderChanged', 'PlanProposed', 'PlanDecided', 'ChatTurnFailed', 'RestorePointCreated', 'RestorePointApplied',
  // PHASE-25: lições aprendidas
  'LessonRecorded', 'LessonUpdated',
  // PHASE-27: registro de problemas (issues)
  'IssueReported', 'IssueResolved',
  // PHASE-34 (EVO-03): Context Passport exportado/importado (o import não altera histórico nem permissões)
  'PassportExported',
  'PassportImported',
  // PHASE-35 (EVO-04): tipo da tarefa do plano (code/test/docs/review/other), base do histórico por tipo
  'TaskKindAssigned',
  // PHASE-36 (EVO-05): integração simulada antes do aceite; aceite seletivo por arquivo
  'IntegrationChecked',
  'TaskPartiallyAccepted',
  // PHASE-37 (EVO-06): decisão humana de aceitar apesar de revisão reprovada ou achado crítico
  'RiskAccepted',
  // PHASE-38 (EVO-07): hooks do projeto aprovados por hash, revogados e executados
  'HookApproved',
  'HookRevoked',
  'HookRan',
  // PHASE-40 (EVO-09): conselho de especialistas e fork de tarefa
  'CouncilHeld',
  'ForkCreated',
  'ForkChosen',
  // PHASE-43 (EVR-032): item do catálogo eureka42.org instalado (hash conferido; não ativado)
  'CatalogInstalled',
  // PHASE-44 (EVR-043): capturas visuais com hash, rede só local salvo autorização
  'VisualCaptured',
] as const;
export type EventType = (typeof EVENT_TYPES)[number];

export const REDACTION_LEVELS = ['SAFE', 'REDACTED', 'SENSITIVE'] as const;

const phaseId = z.string().regex(/^PHASE-\d{2,}$/);
const taskId = z.string().regex(/^TAR-\d{4,}$/);
const attemptId = z.string().regex(/^ATT-\d{4,}$/);
const conversationId = z.string().regex(/^CNV-\d{4,}$/);
const planId = z.string().regex(/^PLN-\d{4,}$/);
const chatMode = z.enum(['manual', 'auto', 'hybrid']);
const plannedTask = z.strictObject({ title: z.string().min(1), provider: z.string().min(1), kind: z.enum(['code', 'test', 'docs', 'review', 'other']), dependsOn: z.array(z.number().int().min(1)) });

/** AER-REQ-065: eventos críticos têm payload validado e sem campos imprevistos. */
export const CRITICAL_PAYLOADS = {
  PhaseCreated: z.strictObject({ title: z.string().min(1) }),
  TaskCreated: z.strictObject({ title: z.string().min(1), reqs: z.array(z.string()) }),
  TaskUpdated: z.strictObject({ from: z.enum(TASK_STATES), to: z.enum(TASK_STATES), reason: z.string().nullable() }),
  PhaseUpdated: z.strictObject({ from: z.enum(PHASE_STATES), to: z.enum(PHASE_STATES), reason: z.string().nullable(), sortOrder: z.number().int().min(1).optional() }),
  TaskDependencyAdded: z.strictObject({ dependsOn: taskId }),
  LegacyImported: z.strictObject({ source: z.string().min(1), events: z.number().int().min(0), phases: z.number().int().min(0), tasks: z.number().int().min(0), artifacts: z.number().int().min(0) }),
  TaskReserved: z.strictObject({ ownerId: z.string().min(1), fencingToken: z.number().int().min(1), expiresAt: z.iso.datetime(), explanation: z.string() }),
  AttemptStarted: z.strictObject({ providerId: z.string().min(1), fencingToken: z.number().int().min(1), branch: z.string().nullable(), baseCommit: z.string().nullable() }),
  AttemptExited: z.strictObject({ state: z.enum(['EXITED', 'FAILED', 'CANCELLED', 'UNKNOWN']), exitCode: z.number().int().nullable(), failureCode: z.string().nullable() }),
  MethodologySourceImported: z.strictObject({ key: z.string().min(1), path: z.string().min(1), sha256: z.string().regex(/^[0-9a-f]{64}$/), requirements: z.number().int().min(0) }),
  RequirementCreated: z.strictObject({ id: z.string().regex(/^REQ-\d{3,}$/), title: z.string().min(1), priority: z.string(), origin: z.string().min(1) }),
  RequirementUpdated: z.strictObject({ id: z.string().regex(/^REQ-\d{3,}$/), field: z.enum(['status', 'approval', 'content']), from: z.string().nullable(), to: z.string(), note: z.string().nullable(), changeId: z.string().nullable() }),
  DecisionRecorded: z.strictObject({ id: z.string().regex(/^DEC-\d{4,}$/), questionId: z.string().min(1), state: z.string(), supersedes: z.string().nullable(), changeId: z.string().nullable() }),
  ChangeRecorded: z.strictObject({ id: z.string().regex(/^CHANGE-\d{4,}$/), reason: z.string().min(1), targets: z.array(z.string()), approvedBy: z.string().min(1) }),
  ConversationStarted: z.strictObject({ conversationId, main: z.string().min(1), mode: chatMode }),
  ChatMessageAdded: z.strictObject({ conversationId, n: z.number().int().min(1), role: z.enum(['user', 'main', 'system']), provider: z.string().nullable(), text: z.string(), redacted: z.boolean(), truncated: z.boolean() }),
  MainProviderChanged: z.strictObject({ conversationId, from: z.string().min(1), to: z.string().min(1) }),
  PlanProposed: z.strictObject({ conversationId, planId, tasks: z.array(plannedTask).min(1), reasons: z.array(z.string()) }),
  PlanDecided: z.strictObject({ planId, decision: z.enum(['approved', 'edited', 'cancelled', 'auto']), by: z.string().min(1) }),
  ChatTurnFailed: z.strictObject({ conversationId, code: z.string().min(1), message: z.string() }),
  RestorePointCreated: z.strictObject({ conversationId, n: z.number().int().min(1), ref: z.string().min(1), commit: z.string().regex(/^[0-9a-f]{40,64}$/), files: z.array(z.string()) }),
  RestorePointApplied: z.strictObject({ conversationId, n: z.number().int().min(1) }),
  TestRunCompleted: z.strictObject({ command: z.string().min(1), exitCode: z.number().int(), total: z.number().int().min(0), passed: z.number().int().min(0), failed: z.number().int().min(0), skipped: z.number().int().min(0) }),
  LessonRecorded: z.strictObject({ id: z.string().regex(/^LES-\d{4,}$/), source: z.string().nullable() }),
  LessonUpdated: z.strictObject({ id: z.string().regex(/^LES-\d{4,}$/), from: z.string(), to: z.enum(['ACTIVE', 'ARCHIVED', 'PROPOSED']), by: z.string().min(1) }),
  IssueReported: z.strictObject({ id: z.string().regex(/^ISS-\d{4,}$/), title: z.string().min(1) }),
  IssueResolved: z.strictObject({ id: z.string().regex(/^ISS-\d{4,}$/), by: z.string().min(1) }),
} as const satisfies Partial<Record<EventType, z.ZodType>>;

export const EventEnvelopeSchema = z.strictObject({
  schemaVersion: z.literal(1),
  eventId: z.uuid(),
  seq: z.number().int().min(1),
  projectId: z.string().min(1),
  phaseId: phaseId.nullable(),
  taskId: taskId.nullable(),
  attemptId: attemptId.nullable(),
  eventType: z.enum(EVENT_TYPES),
  occurredAt: z.iso.datetime(),
  observedAt: z.iso.datetime(),
  actor: z.string().min(1),
  payload: z.record(z.string(), z.unknown()),
  redactionLevel: z.enum(REDACTION_LEVELS),
  payloadSha256: z.string().regex(/^[0-9a-f]{64}$/),
});
export type EventEnvelope = z.infer<typeof EventEnvelopeSchema>;

export function validatePayload(eventType: EventType, payload: unknown): void {
  const schema = (CRITICAL_PAYLOADS as Partial<Record<EventType, z.ZodType>>)[eventType];
  if (schema) schema.parse(payload);
}
