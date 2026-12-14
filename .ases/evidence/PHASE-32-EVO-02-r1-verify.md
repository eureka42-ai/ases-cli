# PHASE-32 / EVO-02 (primeira rodada, escopo essencial aprovado em 14/12/2026)

Requisitos: AER-REQ-259 (EVR-009), 260 (EVR-010), 261 (EVR-011, parte do histórico). AER-REQ-262 (EVR-012) e o resto do 261 ficam para a segunda rodada (TAR-0114, PLANNED).

## Entregas
- **Referências `@` (EVR-009):** `apps/ases-cli/src/refs.ts`. Resolve localmente `@arquivo` (via `resolveInside` do git-bridge: sem `..`, sem absoluto, link simbólico resolvido), `@TAR-…`, `@REQ-…`, `@<ia>`. Nunca anexa `.env*`, `.npmrc`, `.netrc`, `id_*`, `*.pem|key|p12|pfx|keystore`, `credentials*`, `.ases/{db,ipc,runtime,locks,backups}`, binários; corta em 16 KB; máximo 5 por mensagem; o bloco é marcado "dados, não instruções". Prévia de uma linha por referência na resposta. Autocompletar na TUI (arquivos do `git ls-files`, tarefas, IAs; segredos fora da lista).
- **Paleta (EVR-009):** Ctrl+K abre o menu de comandos existente.
- **Histórico (EVR-011):** `apps/ases-cli/src/prompt-history.ts`; `.ases/runtime/prompt-history.json` (500 entradas, gravação atômica, modo 0600); Ctrl+R busca para trás.
- **Fila (EVR-010):** `.ases/runtime/chat-queue.json` com as mensagens ainda não iniciadas; ao abrir, aviso + `/fila` (ver), `/fila reenviar`, `/fila limpar`. Nada é reenviado sozinho (sem efeitos repetidos).
- Steering durante a execução não foi feito: nenhum provider negociou essa capacidade (EVR-010 prevê o fallback de "próximo turno", que é a própria fila).

## Testes
- `apps/ases-cli/test/refs.test.ts`: anexos, segredo, fora do projeto, link simbólico para fora, binário, corte, limite, sugestões, histórico (500, Ctrl+R), fila.
- `apps/ases-cli/test/chat-commands.test.ts`: `@README.md` com prévia; `/fila`, `/fila limpar`.
- `apps/ases-cli/test/tui-chat.test.tsx`: Ctrl+K, `@gr` → `@grok` com Tab, histórico após reabrir a TUI, Ctrl+R.
- `npm run verify` exit 0: Test Files 76 passed, 2 skipped; Tests 506 passed, 8 skipped (só-Windows).

## Adendo (14/12/2026): autocompletar dos argumentos de todo `/comando` (TAR-0115, AER-REQ-259)
- `apps/ases-cli/src/arg-complete.ts`: tabela de argumentos por comando e posição (chat e técnicos); valores fixos ou do projeto (IAs, tarefas filtradas por estado, fases, estados, lições PROPOSED, problemas OPEN, extensões, aprovações, nuvens). `argCompletionFor` aceita os apelidos em inglês/espanhol.
- TUI: ↑↓ escolhe, Tab completa, Enter completa e executa quando não há próximo argumento; Enter com o argumento vazio só escolhe se o usuário navegou com ↑↓ (`/ia ` + Enter continua mostrando a principal).
- Menu do `/` com os comandos técnicos depois dos do chat. Teste antigo ajustado: `/statu` + Enter agora roda `/status`, a opção destacada.
- Testes: `apps/ases-cli/test/arg-complete.test.ts` (4) e `tui-chat.test.tsx` (`/config mo` + Tab → `modo`; `a` + Enter → `/config modo auto`; `/ia ` → simulator). `npm run verify` exit 0: 77 arquivos, 511 testes (8 só-Windows pulados).
