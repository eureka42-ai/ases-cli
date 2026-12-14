# PHASE-38 / EVO-07 — Lifecycle, skills e extensões (14/12/2026)

Requisitos: AER-REQ-279 (EVR-029), 280 (EVR-030), 281 (EVR-031), 282 (EVR-032).

## Já existia (não duplicado)
Registry `/ext` (Skills de .claude/.agents com front matter restrito, MCP do .mcp.json, plugins), scan com veredito, aprovação por hash da operação (`/approval`), compatibilidade por provider, `--ext` por tarefa (só VERIFIED e compatíveis).

## Entregas
- **EVR-029:** `packages/scheduler/src/hooks.ts` — catálogo `HOOK_EVENTS` (7 interceptáveis, 3 marcados como não interceptáveis em vez de simulados); ligados em BeforePlan (chat-session.runPlan), BeforeTask (worker), BeforeTest (test-run), BeforeReview (review), BeforeMerge (/aceitar, após a checagem de integração), AfterTask e OnProviderFailure (chat-run).
- **EVR-031:** declaração `.ases/hooks.json` (`aer-hooks/1`) validada; aprovação pelo hash exato (declaração + scripts do projeto citados no argv), eventos `HookApproved`/`HookRevoked`; execução `execFile` sem shell, env sem credenciais (`scopedEnv`), timeout 1..300 s, saída limitada e redigida; Before* fail-closed; `HookRan` registrado. `/hooks`, `/hooks aprovar|revogar`.
- **EVR-030:** `suggestSkills` + `/ext sugerir TAR-…` (só Skills VERIFIED/INSTALLED; aplicação explícita por `--ext`).
- **EVR-032:** BLOCKED — depende de o eureka42.org publicar o índice do catálogo; nenhum download automático foi implementado.

## Testes
- `packages/scheduler/test/hooks.test.ts`: declaração inválida e evento não interceptável recusados; pendente não roda; aprovação por hash; script editado volta a pendente; revogação; veto por exit≠0, timeout e comando inexistente; AfterTask não veta; `OPENAI_API_KEY` não chega ao hook; `HookRan` registrado; sugestão de Skills.
- `npm run verify` exit 0: 82 arquivos, 541 testes (8 só-Windows pulados).
