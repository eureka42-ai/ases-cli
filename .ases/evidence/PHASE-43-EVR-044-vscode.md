# PHASE-43 — EVR-044 extensão do VS Code (14/12/2026)

Requisito: AER-REQ-294. Decisão: ADR-0025. Aprovado pelo proprietário ("Extensão para VS Code").

- `extensions/vscode/` (ases-vscode 0.1.0, publisher eureka42): TreeView nativa (fases → tarefas, ícone por estado, IA, requisitos, dependências), barra de status com contagem por estado, canal "ASES" com eventos, botões para abrir `ases`/`ases-tar` no terminal. pt-BR/en/es (package.nls + l10n). Ícone da marca (eureka42-icone-noite).
- Somente leitura via `ases-tar --json` e `--follow --format jsonl --from-seq`; sem IPC próprio, sem token, sem webview.
- `test/e2e/vscode-feed.test.mjs` (engine real em outro processo): engine parado → OFFLINE sem snapshot; snapshot com fase/tarefa; evento ao vivo sem repetir o snapshot; contagem READY 1; ases-tar ausente → NOT_INSTALLED.
- Smoke no VS Code 1.116.0 instalado (`extensions/vscode/test/run.mjs`, @vscode/test-electron 3.1.0 sem baixar VS Code): projeto real com engine rodando → `{"link":"LIVE","tasks":2,"phases":["PHASE-01"],"status":"$(pulse) ASES PLANNED 1 · READY 1"}`, exit 0, sem avisos de manifesto.
- Pacote: `vsce package` → ases-vscode-0.1.0.vsix, 15 arquivos, 20,5 KB (sem dependências em runtime).
- `npm run verify` exit 0: 87 arquivos, 553 testes (8 só-Windows pulados). O pacote npm do AER não muda de dependências.
- Marketplace: não publicado (exige publisher e token do titular).
