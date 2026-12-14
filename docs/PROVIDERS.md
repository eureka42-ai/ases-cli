# Providers: estado, paridade e limitações (atualizado na PHASE-31 / EVO-01, 13/12/2026)

`ases doctor` e `/doctor` (na sessão) mostram o estado ao vivo deste computador: versão, contrato, **login** (AUTHENTICATED só onde há comando oficial de status; nos ACP fica UNKNOWN até a sessão abrir), protocolo e a ação a tomar. Rodam só `--version` e o status oficial de login, sem prompt e sem custo. A pesquisa que fundamenta cada flag está em `docs/PROVIDERS_PESQUISA.md`.

| Provider | Integração | Auth | Contrato | Testado com | Real executado? |
|---|---|---|---|---|---|
| `simulator` | processo Node local | nenhuma | **SIMULATED** | testes + CI 8/8 | n/a |
| `claude` | `claude -p --output-format stream-json --verbose --restricted --permission-prompts none --no-session-persistence --strict-mcp-config` | OFFICIAL_CLI_SESSION (login do próprio cliente) | **VERIFIED em 2.1.330** (outras versões: UNVERIFIED) | fixture real redigida + falso binário | **SIM**, smoke 23/11/2026 (`.ases/evidence/TAR-0035-smoke-real.md`) |
| `codex` | `codex exec --json --ephemeral --ignore-user-config -C <worktree> -s workspace-write -c approval_policy="never" --disable shell_tool --disable unified_exec --disable plugins` (sem shell, sem MCP, sem a config pessoal) | OFFICIAL_CLI_SESSION | **VERIFIED em 0.177.4** (faixa `[0.177.0, 0.178.0)`) | fixtures reais redigidas (escrita, shell negado, shell via `node_repl` antes da correção) + falso binário | **SIM**, smoke 14/12/2026 |
| `kimi` | ACP: `kimi acp` (cliente ACP do AER, `@aer/provider-acp`) | OFFICIAL_CLI_SESSION (`kimi login`) | **VERIFIED em 1.50.0** (outras da faixa `[1.50.0, 1.51.0)`: UNVERIFIED) | fixture real redigida + falso servidor ACP | **SIM**, smoke 23/11/2026 (`.ases/evidence/TAR-0041-smoke-real.md`) |
| `opencode` | ACP: `opencode acp` (a 2.4.1 removeu `--cwd`) + `OPENCODE_CONFIG_CONTENT` forçando `ask` | credenciais do próprio OpenCode (`opencode auth login`) | **VERIFIED em 2.4.1** (outras da faixa `[2.4.1, 2.5.0)`: UNVERIFIED) | fixture real redigida + falso servidor ACP | **SIM**, smoke 23/11/2026, inclusive pelo motor |
| `google` | ACP: **Antigravity CLI** `agy acp --sandbox` (o Gemini CLI deixou de aceitar login de conta Google em planos individuais) | login do próprio `agy` (Google) | **VERIFIED em 1.5.13** (outras da faixa `[1.5.13, 1.6.0)`: UNVERIFIED) | fixture real redigida + falso servidor ACP | **SIM**, smoke 23/11/2026, inclusive pelo motor |
| `grok` | ACP: **Grok Build** `grok --sandbox enabled --deny Bash --deny run_terminal_command agent [-m <modelo>] stdio` (sem `session/set_model`; extensões `_x.ai/*` ignoradas) | login do próprio `grok` (`grok login`, SuperGrok/X Premium+) ou `XAI_API_KEY` | **VERIFIED em 1.0.112** (outras da faixa `[1.0.112, 1.1.0)`: UNVERIFIED) | fixtures reais redigidas: escrita, shell negado, shell executado sem permissão, não autenticado + falso servidor ACP | **SIM**, smoke 14/12/2026 |
| `muse` | ACP: **Muse Code** `muse acp --no-session-log [--model <id>]` (sessão em `promptUnmatched`: os pedidos de permissão chegam ao AER) | login do próprio `muse` (`muse login`) ou `META_API_KEY` | **UNVERIFIED** (faixa `[1.4.28, 1.5.0)`) | fixtures reais redigidas: turno com o provedor `echo` (sem modelo), não autenticado e 402 de cobrança (1.4.28) | parcial: a conta logada responde `402 Billing verification failed`; escrita e shell negado aguardam crédito na Meta |

**VERIFIED** vale só para a versão exata cuja saída real foi capturada, redigida e versionada (`test/fixtures/real-*`, TAR-0035). Qualquer outra versão dentro da faixa aceita aparece como **UNVERIFIED**: o parser vem da documentação oficial e não foi validado contra saída real daquela versão (§7.6). Os caminhos de erro (auth expirada e limite atingido) continuam derivados da documentação mesmo nas versões VERIFIED.

## Paridade (o que cada um entrega ao AER hoje)
| Capacidade | claude | codex | kimi | opencode | google | grok | muse |
|---|---|---|---|---|---|---|---|
| Execução headless com stream estruturado | stream-json | exec --json | ACP | ACP | ACP (`agy`) | ACP | ACP |
| Quem decide permissões | flags fixas (`--restricted`, `--permission-prompts none`) | sandbox `workspace-write` + `approval_policy=never` | **AER**, pedido a pedido (`session/request_permission`; o caminho vem do `diff`) | **AER**, pedido a pedido (com `ask` forçado) | **AER**, pedido a pedido (+ `--sandbox` do agy) |
| Shell | bloqueado (`--restricted`) | **desligado** (`--disable shell_tool/unified_exec`); comando ou MCP que rode mesmo assim = SECURITY_VIOLATION | negado (`execute` → `reject_once`) | negado | negado | negado pela regra `--deny Bash` do próprio grok; se rodar sem permissão, SECURITY_VIOLATION | negado (`execute` → `reject_once`) |
| Uso de tokens | sim (result) | sim (turn.completed) | **não** (o ACP v1 não reporta) | **não** | **não** | **não** | **não** (`usage_update` sem tokens) |
| Cancelamento | árvore de processos | árvore de processos | árvore de processos (o fim do stdin encerra limpo) | idem | idem | idem | idem |
| Contrato | VERIFIED 2.1.330 | VERIFIED 0.177.4 | VERIFIED 1.50.0 | VERIFIED 2.4.1 | VERIFIED 1.5.13 (agy) | VERIFIED 1.0.112 | UNVERIFIED 1.4.28 |
| Modelo pelo `/modelo` | `--model` | `-m` | `session/set_model` | não (opencode.json) | `session/set_model` | `grok agent -m` (`grok models` lista) | `muse acp --model` |

## Capacidades anunciadas no `initialize` (EVR-006)
Lidas de saídas **reais** capturadas, não de documentação. O AER registra (status `CAPABILITIES` no stream, função `acpCapabilities`) e **não usa** load/resume/fork nesta fase: cada tarefa abre sessão nova e a continuidade é o handoff do AER (ADR-0019). Steering, anexos e navegador também não são usados pelo AER; `/modelo` é o único recurso por capability.

| Agente (versão capturada) | load | resume | fork | list | imagem | áudio | MCP http |
|---|---|---|---|---|---|---|---|
| grok 1.0.112 | sim | sim | não | sim | sim | não | sim |
| muse 1.4.28 | não | não | não | não | sim | não | sim |
| opencode 2.4.1 | sim | sim | sim | sim | sim | não | sim |

Códigos de erro do ACP: `RATE_LIMITED`, `BILLING_REQUIRED` (402/cobrança, troca de IA), `AUTH_EXPIRED`, `NOT_AUTHENTICATED`, `TASK_FAILED`.

Faixas de versão (fora delas: `UNSUPPORTED_VERSION`): kimi `[1.50.0, 1.51.0)`, opencode `[2.4.1, 2.5.0)`, agy `[1.5.13, 1.6.0)`, grok `[1.0.112, 1.1.0)`, muse `[1.4.28, 1.5.0)`.

## Regras que valem para os providers reais
- **Consentimento por run (AER-REQ-123):**
  - Tarefa de provider real só roda com `/run --consent <ids>` (p.ex. `claude,codex,kimi,opencode,google,cursor,grok,muse`).
  - Sem isso, a tarefa fica `BLOCKED CONSENT_REQUIRED` e **nada é executado, nem o probe**.
  - O aceite fica registrado como `ApprovalGranted`.
- **Paralelismo 1 por provider real** (`maxPerProvider`). `claude:<modelo>` conta como `claude`. O motivo são os termos de uso individual; ver a pesquisa.
- **Credenciais isoladas (AER-REQ-117/127):** cada adapter recebe o ambiente sem as variáveis de credencial dos outros providers (`scopedEnv`). Teste: `OPENAI_API_KEY` nunca chega ao `claude`, e `ANTHROPIC_API_KEY` nunca chega ao `codex`.
- **O AER nunca faz login** e nunca lê arquivos de credencial dos clientes (AER-REQ-121/126). Login ausente ou expirado aparece como `NOT_AUTHENTICATED`/`AUTH_EXPIRED`, com a instrução de logar no próprio cliente.
- **Flags proibidas:** `--dangerously-*`, `bypassPermissions`, `--bare` (com assinatura), `danger-full-access`, `--trust`.
- **Versão fora da faixa testada é recusada** (`UNSUPPORTED_VERSION`): claude `[2.1.0, 2.2.0)`, codex `[0.177.0, 0.178.0)`. A faixa do Codex é estreita porque o CLI muda rápido.
- **Destino da tarefa:**
  - Stream sem o evento final (`result` / `turn.completed`) dá `NO_RESULT`, e a tarefa falha.
  - Tipo de evento desconhecido do vendor é registrado (`UNRECOGNIZED_EVENT`) e não falha a tarefa.
  - JSON inválido dá `PARSE_ERROR`, e a tarefa falha.
- **Uso:** só tokens reportados pelo cliente, com a fonte. O `total_cost_usd` do Claude **não** é registrado como gasto, porque em assinatura ele não é cobrança (§8.1).

## Limitações conhecidas
| Limitação | Efeito | Quando resolver |
|---|---|---|
| Sem canal de aprovação | claude: `--permission-prompts none` (o que pediria aprovação é negado); codex: `approval_policy="never"` | PHASE-10 (`/approval`) |
| Prompt vai no argv | o conteúdo das instruções fica visível no `ps` do próprio usuário | trocar por stdin quando `SpawnOptions` aceitar stdin |
| Erros de auth/limite classificados por texto | uma mensagem nova do vendor pode cair em `TASK_FAILED` | quando houver captura real de um erro (não provocável sem custo) |
| Codex 0.177.4 com só o shell desligado rodou `ls` pelo MCP `node_repl` (plugins do app do ChatGPT na config pessoal) | o AER roda o codex com `--ignore-user-config --disable plugins` e trata qualquer `mcp_tool_call` como SECURITY_VIOLATION; a escrita sai pelo `apply_patch` (`file_change`) | — |
| Windows + codex instalado via npm (`codex.cmd`) | `UNSUPPORTED_VERSION` ("shim .cmd não roda sem shell") | PHASE-15 |
| `codex app-server` (preferido pelo §7.3) | não usado: é `[experimental]` (0.170.0 e 0.177.4) | quando sair de experimental (ADR-0019) |
| `codex login status` escreve no stderr | tratado (verificado em 23/11/2026) | — |
| Agentes ACP sem comando oficial de status de login usado pelo AER | o `doctor` mostra login **UNKNOWN** (nunca presumido) e a ação de login; a falta de login aparece no `session/new` (`NOT_AUTHENTICATED`, capturado de grok e muse) | — |
| OpenCode: o pedido de permissão foi observado **com** `OPENCODE_CONFIG_CONTENT` forçando `ask`; sem ele, não testado | se uma versão futura ignorar a variável, as ações não passam pelo AER; o diff da worktree continua autoritativo | — |
| ACP: edições viram `file_change` `modify` (o protocolo não distingue criar/alterar) | o tipo exato vem do diff da worktree | — |
| Kimi 1.50.0 não manda `kind`/`locations`; o caminho só aparece no `diff` do pedido de permissão | o AER deduz `edit` a partir do diff; um pedido sem diff e sem kind é negado | — (comportamento do vendor) |
| Kimi tenta conferir o trabalho via Shell | o pedido é negado; a tarefa termina normal | — |
| Shell negado: OpenCode 2.4.1 encerra o turno como `cancelled`, e a tarefa fica FAILED (`TASK_FAILED`); Kimi e agy terminam normal | resultado honesto; o agente não contorna | — |
| Título de ferramenta `execute` pode conter o comando (agy: `ls -la`) | o AER registra `[comando omitido]` | — |
| Grok 1.0.112 roda comandos "seguros" (`ls`) **sem pedir permissão** ao cliente ACP; `--disallowed-tools` não tem efeito no modo `agent` (capturado em 14/12/2026) | o AER passa a regra `--deny Bash` (o próprio grok recusa) e, em qualquer agente ACP, um `execute` em execução ou concluído sem concessão vira **SECURITY_VIOLATION** e para a tarefa | — |
| Grok lê e lista arquivos (`list_dir`, leitura) sem pedido de permissão | a política de caminhos do AER não vê essas leituras; o limite é o `--sandbox enabled` do grok e a worktree isolada | — (comportamento do vendor) |
| Muse com a conta sem crédito: `402 Billing verification failed` | vira `BILLING_REQUIRED` e o chat troca de IA (não é tratado como falta de login) | crédito/assinatura na Meta |
| Gemini CLI (`gemini --acp`) não é mais usado | login de conta Google encerrado para planos individuais em 18/06/2026; o provider `google` usa o Antigravity CLI | — |
| Termos de uso (assinatura em orquestração) | o responsável declarou em 23/11/2026 que todos os vendors autorizaram; os documentos não estão no repositório | — |
