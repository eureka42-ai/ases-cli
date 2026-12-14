# PHASE-33 — Correções de segurança S2 e S3; Codex 0.177 (14/12/2026)

Confirmadas pelo responsável em 14/12/2026 ("S2 e S3 confirme"). Requisitos: AER-REQ-109, 164, 295; AER-REQ-127 (credenciais).

## S2 — segredos no /sincronizar
- `apps/ases-cli/src/sync.ts`: `SECRET_PATTERNS`/`isSecretFile`; GitHub: depois do `git add -A`, segredos saem do índice (`reset`/`rm --cached`), com aviso; segredo já commitado antes é apontado. Nuvem: `cloudFilters()` (`+ *.example`, `- <segredo>`, `- <estado local>`).
- Teste com git real (`apps/ases-cli/test/sync.test.ts`): `.env` e `chave.pem` fora do remoto, `.env.example` e `app.js` dentro; aviso de segredo antigo.
- Achado ampliado: o caminho do GitHub (`git add -A`) também levava `.env` fora do `.gitignore` — pior que o da nuvem registrado na EVO-00.

## S3 — shell do Codex (ADR-0020)
- Smoke real (conta do responsável, codex 0.177.4, que se autoatualizou e estava fora da faixa `[0.170.0, 0.171.0)`): só com `--disable shell_tool --disable unified_exec`, o codex usou o MCP `node_repl` para escrever e rodar `ls` via `child_process` (fixture `real-0.177.4-node-repl-shell.jsonl`).
- Correção: `--ignore-user-config --disable plugins` + shell desligado; `command_execution` e `mcp_tool_call` → `SECURITY_VIOLATION`. Smoke depois: escrita por `apply_patch` (`file_change`, fixture `real-0.177.4-write.jsonl`) e `ls` recusado (`real-0.177.4-shell-denied.jsonl`).
- Codex: faixa `[0.177.0, 0.178.0)`, VERIFIED 0.177.4. Chamadas reais: 6 turnos curtos no codex (2 recusados por versão, sem consumo).

## Muse
- Modo gratuito `--provider local` (Ollama) exige `MUSE_EXPERIMENTAL_LOCAL_MODELS` e **64 GB de memória**; indisponível nesta máquina. Muse segue UNVERIFIED (decisão do responsável: não assinar).

## Regressão
`npm run verify` exit 0: 77 arquivos, 515 testes (8 só-Windows pulados).
