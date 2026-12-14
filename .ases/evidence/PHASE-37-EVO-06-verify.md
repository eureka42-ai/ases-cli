# PHASE-37 / EVO-06 — Evidence Engine e revisão crítica (14/12/2026)

Requisitos: AER-REQ-275 (EVR-025), 276 (EVR-026), 277 (EVR-027), 278 (EVR-028).

## Já existia (não duplicado)
`/evidence add` com SHA-256; `/test` rodado pelo runtime (exit, duração, ambiente, log com hash); revisão independente somente leitura (revisor que escreve = INVALID); COMPLETED exige evidência ou teste; cadeia de integridade dos eventos e `/verificar` (replay).

## Entregas
- **EVR-025/026/028:** `apps/ases-cli/src/conformity.ts` + `/conformidade` (/compliance): requisito → tarefas → commits (TaskMerged, conferidos no git) → testes do runtime → revisões → evidências (hash reconferido; origem runtime = LOG, humana = EVIDENCE). Estados PASS/FAIL/BLOCKED/UNKNOWN com motivo; órfãos; evidências alteradas; commits sumidos. Relatório `.ases/reports/conformidade.md`.
- **EVR-027:** `REVIEW_PROFILES` (segurança, concorrência, arquitetura, performance, acessibilidade, dados); `/review … --perfil`; achados classificados; `countCritical`; `profile` e `critical` no evento e no relatório.
- **EVR-028:** `/aceitar` bloqueia revisão REJECTED ou com crítico até `--assumo-risco <motivo>` (evento `RiskAccepted`).

## Testes
- `apps/ases-cli/test/conformity.test.ts`: PASS só com teste do runtime; tarefa concluída só com "relatório da IA" = UNKNOWN; evidência alterada = FAIL; commit inexistente = FAIL; requisito órfão; tarefa órfã; contagem de críticos.
- `apps/ases-cli/test/chat-commands.test.ts`: aceite bloqueado por revisão crítica; `--assumo-risco` sem motivo recusado; com motivo grava `RiskAccepted`.
- e2e `test/e2e/continuity.test.mjs` ajustado ao novo formato do `/review` (achados críticos na linha).
- `npm run verify` exit 0: 81 arquivos, 537 testes (8 só-Windows pulados).
