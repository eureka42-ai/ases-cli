# PHASE-31 / EVO-01 — Provider Doctor e interoperabilidade (14/12/2026)

Requisitos: AER-REQ-255 (EVR-005), 256 (EVR-006), 257 (EVR-007), 258 (EVR-008); AER-REQ-060/164 (shell e caminhos).

## Entregas
- **EVR-005 doctor:** `apps/ases-cli/src/doctor.ts`, usado por `ases doctor` e `/doctor`. Login AUTHENTICATED só com comando oficial (claude, codex, cursor); ACP = UNKNOWN com a ação de login; versão fora da faixa mostra a faixa testada. Teste: `apps/ases-cli/test/doctor.test.ts`.
- **EVR-006 capacidades:** `acpCapabilities` lê o `initialize` real; status `CAPABILITIES` no stream; matriz em `docs/PROVIDERS.md`. Nada é usado (ADR-0019).
- **EVR-007 fixtures e contrato:**
  - Muse passa a usar `muse acp` (o `--help` 1.4.28 tem ACP; a documentação não citava); `@aer/provider-muse` removido.
  - Fixtures reais redigidas em `packages/provider-acp/test/fixtures/`: grok 1.0.112 (não autenticado, escrita, shell negado, shell executado sem permissão); muse 1.4.28 (turno `echo`, não autenticado, 402 de cobrança).
  - **Achado de segurança:** grok 1.0.112 rodou `ls` (`execute`) sem `session/request_permission`; `--disallowed-tools` não teve efeito no modo agent. Correções: `--deny Bash` no grok (o grok recusa: "Denied by permission policy: deny rule on bash") e detecção genérica no cliente ACP (`execute` em execução/concluído sem concessão → `SECURITY_VIOLATION`).
  - Extensões `_x.ai/*` ignoradas (ACP v1). `BILLING_REQUIRED` para 402/cobrança (troca de IA no chat).
  - Testes de contrato: fragmentação (stream), linha inválida, fim sem resultado, timeout, **cancelamento no meio do turno** (novo), versão fora da faixa, replays reais.
  - **grok VERIFIED em 1.0.112**; muse continua UNVERIFIED (conta sem crédito: `402 Billing verification failed`).
- **EVR-008:** `docs/ADRs/ADR-0019.md` — Codex fica no `exec` (App Server `[experimental]` na 0.170.0); nenhuma sessão nativa retomada.

## Smoke real (consentimento)
Autorizado pelo responsável ao pedir "faça o EVO-01 até o done" (EVR-007 prevê smoke opt-in). Pasta temporária com repositório git vazio, modo WORKTREE_WRITE.
- grok 1.0.112: 7 turnos curtos ("Diga olá." ×1, criar `hello.txt` ×3, rodar `ls` ×3), na conta do responsável.
- muse 1.4.28: 1 turno, recusado pela Meta com 402 (sem consumo). Turno `echo`: sem modelo, sem custo.
- Nenhuma credencial lida pelo AER; fixtures sem caminhos pessoais, hostname, IDs de conta ou de equipe.

## Regressão
`npm run verify` exit 0: Test Files 75 passed, 2 skipped; Tests 499 passed, 8 skipped (só-Windows).

## Pendências fora do gate
- Muse VERIFIED: precisa de crédito na conta Meta para capturar escrita e shell negado.
- S2 (`/sincronizar` leva `.env` para a nuvem) e S3 (shell do Codex no sandbox) seguem para decisão (EVO-03 / ADR).
