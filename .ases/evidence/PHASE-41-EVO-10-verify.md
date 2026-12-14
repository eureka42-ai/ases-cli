# PHASE-41 / EVO-10 — Mission Control (14/12/2026)

Requisitos: AER-REQ-291 (EVR-041), 292 (EVR-042), 293 (EVR-043), 294 (EVR-044). Decisão: ADR-0023.

## Já existia (não duplicado)
`ases-tar` somente leitura (token de monitor; RPC mutante recusado — `packages/ipc/test/ipc.test.ts` "denies mutating RPC for the monitor role"), TUI com fases/tarefas/dependências/requisitos/última ação, filtros --task/--phase/--errors, modo linha, JSONL com estado no stderr, reconexão com dedupe por seq e releitura em lacuna (`test/e2e/two-processes.test.mjs`: crash e reinício sem lacuna nem duplicata).

## Entregas
- **EVR-041:** `--agent <ia>` (TUI e modo linha; `matchesAgent` casa id com ou sem modelo, nunca prefixo solto).
- **EVR-042:** `--history` (replay paginado de 500 em 500 pelo token de monitor; erro `HISTORY_GAP` se faltar seq; `--from-seq`, filtros e JSONL); progresso por contagem de estados (`stateCounts`) no modo linha, sem percentual.
- **EVR-043:** BLOCKED — runner de navegador exige dependência nova e rede autorizada (ADR-0023).
- **EVR-044:** avaliada por ADR-0023; não iniciada (exige ADR próprio e aprovação dos titulares).

## Testes
- `test/e2e/two-processes.test.mjs`: `--history --format jsonl` devolve seq 1..6 em ordem com engine real em outro processo; `--from-seq 4 --task TAR-0001` devolve 5,6.
- `test/e2e/bins.test.mjs`: `--history` sem engine sai 1 com `ENGINE_NOT_RUNNING` e stdout vazio (não finge histórico vazio).
- `apps/ases-tar/test/format.test.ts`: `matchesAgent`, `stateCounts`.
- `npm run verify` exit 0: 84 arquivos, 546 testes (8 só-Windows pulados).
