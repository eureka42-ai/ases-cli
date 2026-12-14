# PHASE-34 / EVO-03 — Context Passport (14/12/2026)

Requisitos: AER-REQ-263 (EVR-013 pacote versionado), 264 (EVR-014 compactação), 265 (EVR-015 export/import seguro), 266 (EVR-016 retomada e contexto desatualizado). Decisão: ADR-0021.

## Entregas
- `apps/ases-cli/src/passport.ts`: `buildPassport` (seções, hashes, compactação por prioridade, limite 1 MB), `parsePassport` (tamanho, JSON, esquema, integridade do pacote e das seções, caminhos, segredos, hashes), `staleness` (commit base, HEAD, arquivos mudados/ausentes), `passportContext` (texto "dados, não instruções"), `writePassport` (só dentro do projeto, modo 0600).
- `/passaporte`, `/passaporte exportar [arquivo]`, `/passaporte importar <arquivo>` (+ /passport, /pasaporte; autocompletar dos passaportes em `.ases/passports/`). Eventos `PassportExported`/`PassportImported` (sem conteúdo).
- O contexto importado entra uma única vez na próxima mensagem à principal (`ChatSession.importedContext`).

## Testes (apps/ases-cli/test/chat-commands.test.ts)
- Exporta com o simulator; importa com **outra IA principal (simulator-2)**; a mensagem seguinte leva o passaporte e a outra não (uma vez só).
- Recusa: campo alterado (INTEGRITY), esquema (SCHEMA), JSON inválido, maior que 1 MB (TOO_LARGE), caminho `..` (PATH) e `.env` (SECRET) mesmo com hashes recalculados (passaporte forjado).
- Contexto desatualizado: `README.md` mudado depois da exportação é apontado.
- Compactação: sob limite apertado, a conversa sai primeiro e as tarefas em aberto ficam.
- `npm run verify` exit 0: 77 arquivos, 517 testes (8 só-Windows pulados).
