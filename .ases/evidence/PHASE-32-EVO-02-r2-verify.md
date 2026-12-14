# PHASE-32 / EVO-02 — segunda rodada (14/12/2026, TAR-0114)

Requisitos: AER-REQ-261 (EVR-011: modos, notificações) e AER-REQ-262 (EVR-012: diff navegável, anexos de imagem).

## Entregas
- **Diff navegável:** `apps/ases-cli/src/diff-view.tsx` (`parseUnifiedDiff`, `DiffViewer`); `taskDiff` exportado de `continuity-commands.ts`; `/diff TAR-…` e `/ver TAR-…` abrem a tela na TUI (só leitura; ações pendentes no rodapé).
- **Modos:** `viewMode`/`setViewMode` (config pessoal); `/config visual normal|compacto|debug|iniciante`; compacto oculta atividade, debug mostra status técnicos, iniciante mostra dicas.
- **Notificações opt-in:** `apps/ases-cli/src/notify.ts` (osascript/notify-send via execFile, sem shell, textos fixos); `notifyEnabled`/`setNotify`; `/config notificações on|off`; plano concluído e resposta > 30 s.
- **Imagens:** `AgentRunRequest.images`; `@imagem` (png/jpg/gif/webp, ≤ 5 MB, ≤ 3, dentro do projeto via `resolveInside`); ACP envia blocos `image` só com `promptCapabilities.image` negociado, senão nota no texto; codex `-i`; demais IAs: aviso e a imagem não sai.

## Testes
- `apps/ases-cli/test/evo02-r2.test.tsx`: parser do diff; tela (→ trecho 2/2, ↓ binário, Esc fecha, pendências); modo e notificação pessoais com padrão normal/desligado; argv do notificador por SO.
- `apps/ases-cli/test/refs.test.ts`: imagem anexada como caminho; >5 MB, fora do projeto e >3 recusados.
- `packages/provider-acp/test/acp.test.ts`: bloco `image` só com suporte anunciado; nota sem suporte. `packages/provider-codex/test/codex.test.ts`: `-i`.
- `npm run verify` exit 0: 79 arquivos, 530 testes (8 só-Windows pulados).
