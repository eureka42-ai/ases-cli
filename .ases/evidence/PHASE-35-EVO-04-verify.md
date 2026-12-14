# PHASE-35 / EVO-04 — Scheduler adaptativo, DAG e orçamento (14/12/2026)

Requisitos: AER-REQ-267 (EVR-017), 268 (EVR-018), 269 (EVR-019), 270 (EVR-020).

## Já existia (não duplicado)
DAG com dependências e ciclo recusado (`/dep add`), leases com fencing e expiração, `maxPerProvider`, backpressure pelo limite por IA, troca por erro classificado (SWAP_CODES), cooldown de 15 min após RATE_LIMITED, limites de 2 trocas e 2 refações, handoff idempotente.

## Entregas
- **EVR-017:** evento `TaskKindAssigned`; `providerHistory` (tentativas, acertos, refações por IA e tipo); `assignProviders` ordena por ocupação, depois por `historyScore` (Laplace − refações; amostra < 3 = neutra 0,5), depois alfabético — sem ranking por marca; razão explicada no plano.
- **EVR-018:** `criticalPath` (maior cadeia aberta) no `/schedule`.
- **EVR-019:** `ChatConfig.budget` (tentativas/tokens/minutos) validado; `executePlan` não troca, não refaz e não libera dependentes após `BUDGET_EXCEEDED`; `PlanResult.usage` com `tokensUnknownFrom` (UNKNOWN ≠ 0) no resumo; `/config orçamento`.
- **EVR-020:** `ChatConfig.accounts` (config pessoal) e `/config conta`; troca por RATE_LIMITED/BILLING_REQUIRED/PROVIDER_COOLDOWN não vai para a mesma conta declarada. Nenhuma credencial é inspecionada.

## Testes
- `packages/scheduler/test/history.test.ts`: neutralidade com amostra pequena, melhor histórico por tipo, refações, distribuição por ocupação, leitura dos eventos, caminho crítico.
- `packages/scheduler/test/chat-run.test.ts`: mesma conta não recebe a troca; orçamento de 1 tentativa impede a troca e o resumo mostra o consumo.
- `npm run verify` exit 0: 78 arquivos, 524 testes (8 só-Windows pulados).
- Benchmark antes/depois (EVR-017 pede comparação): o efeito depende de histórico real de uso; os testes fixam o comportamento determinístico, sem alegar ganho universal.
