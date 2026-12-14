# PHASE-36 / EVO-05 — Smart Merge e integração verificável (14/12/2026)

Requisitos: AER-REQ-271 (EVR-021), 272 (EVR-022), 273 (EVR-023), 274 (EVR-024).

## Já existia (não duplicado)
Reservas de recurso por tarefa (`--resources`, PHASE-05) e limites de escrita por tipo (PHASE-26) — EVR-021; merge serializado por trava no banco, exigência de árvore limpa, `merge --abort` em conflito sem auto-resolução, COMPLETED só com evidência; `resolveInside` contra fuga por symlink/`..`/absoluto.

## Entregas
- **EVR-022/023:** `simulateIntegration` (`packages/scheduler/src/merge.ts`): worktree `INT-xxxx` do AER no commit atual do alvo; merge das branches das tarefas; teste autorizado do projeto (sem shell); evento `IntegrationChecked` com tarefas, base, ok, testes, conflito e SHA-256 do diff; limpeza e remoção da worktree e da branch. `/aceitar` só integra com a checagem verde e a base inalterada.
- **EVR-024:** `selectiveBranch` + `/aceitar TAR-… --arquivos …` (só arquivos da tarefa; os outros listados como não aceitos; evento `TaskPartiallyAccepted`); `mergeTask` aceita a branch montada. Seleção por hunk: não implementada (limitação registrada).

## Testes (`packages/scheduler/test/integration.test.ts`, git real)
- Duas tarefas verdes isoladas que quebram juntas: recusa com testes do conjunto falhando; checkout do usuário intacto; worktree INT removida; eventos com base e hash.
- Conflito entre tarefas: arquivos apontados, nada integrado, nenhum teste rodado.
- Sem teste autorizado: ok, mas "sem teste autorizado" (nunca PASS falso).
- Aceite seletivo: só o arquivo escolhido na branch; arquivo fora da tarefa recusado.
- `npm run verify` exit 0: 80 arquivos, 534 testes (8 só-Windows pulados).
