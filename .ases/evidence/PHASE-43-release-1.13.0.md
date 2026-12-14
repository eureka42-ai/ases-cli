# Release 1.13.0 (14/12/2026)

- Autorizada pelo proprietário ("sim" à pergunta de publicar a 1.13.0); autenticação por biometria (fluxo web do npm 12).
- Gates antes de publicar: `npm run verify` (553 testes), `pack.mjs` (22 internos + 41 terceiros, sem playwright/vscode no pacote), `pack-smoke.mjs` 12/12 ok (pwsh NOT_RUN), CI do commit d672db5 verde nos 9 jobs (windows-11-arm passou na segunda execução: instabilidade conhecida do teste multiprocesso de lease).
- `@eureka42-ai/aer@1.13.0` publicado; `dist-tags.latest = 1.13.0`. Tag v1.13.0 em eureka42-ai/ases-cli.
