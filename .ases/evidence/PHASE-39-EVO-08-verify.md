# PHASE-39 / EVO-08 — Code Intelligence e busca contextual (14/12/2026)

Requisitos: AER-REQ-283 (EVR-033), 284 (EVR-034), 285 (EVR-035), 286 (EVR-036). Decisão: ADR-0022.

## Entregas
- `apps/ases-cli/src/code-index.ts`: `extract` (símbolos, imports, citações de requisito por linha), `updateIndex` (incremental pelo blob do git; modificados com hash git-compatível em memória; exclui segredos, binários, >1 MB, `.ases/`), `search`, `findSymbol`, `importers`, `requirementRefs`.
- Comandos `/indice [apagar]`, `/busca`, `/simbolo`, `/impacto`, `/grafo` (+ /index, /search, /symbol, /impact, /graph). Citação `arquivo:linha @hash`; grafo separa citação extraída do código × ligação manual (tarefas).
- `.ases/index/` fora do git (template e .ases/.gitignore) e do `/sincronizar` (CLOUD_EXCLUDES).

## Medição (repositório do AER, macOS arm64, 14/12/2026)
- 315 arquivos indexados; índice de 150 KB; montagem a frio 100 ms; segunda execução 19 ms com 0 arquivos relidos; ~80 MB de memória residente do processo Node.
- Consulta conhecida: `runHooks` → `packages/scheduler/src/hooks.ts:114` (encontrado). Não há conjunto rotulado para precisão/recall amplos; a comparação com Tree-sitter fica para quando um caso medido falhar (ADR-0022).

## Testes (`apps/ases-cli/test/code-index.test.ts`)
Extração; índice incremental (0 relidos sem mudança; 1 relido após editar; hash igual ao `git hash-object`); `.env` e `.ases/` fora; busca com citação; impacto por import relativo; requisito citado; arquivo removido sai do índice. `npm run verify` exit 0: 83 arquivos, 543 testes (8 só-Windows pulados).
