# STATUS

Gerado pelo engine a partir do banco (`.ases/db/ases.sqlite`). Último evento: seq 1564 (ApprovalGranted, 2026-12-14T17:34:54.115Z)

## Fases
| Fase | Título | Estado |
|---|---|---|
| PHASE-01 | Repositório e bootstrap seguro | COMPLETED |
| PHASE-02 | SQLite + eventos + estados | COMPLETED |
| PHASE-03 | Dois executáveis e IPC | COMPLETED |
| PHASE-04 | TUI utilizável + marca Eureka42 | COMPLETED |
| PHASE-05 | Scheduler, DAG e isolamento Git | COMPLETED |
| PHASE-06 | Motor de provider e simulador determinístico | COMPLETED |
| PHASE-07 | Claude Code oficial e Codex oficial | COMPLETED |
| PHASE-08 | Kimi, OpenCode e Google | COMPLETED |
| PHASE-09 | ASES-300/500 e rastreabilidade | COMPLETED |
| PHASE-10 | Segurança e registry de extensões | COMPLETED |
| PHASE-11 | Continuidade, métricas e review | COMPLETED |
| PHASE-12 | Daemon local, portabilidade final e release multiplataforma | COMPLETED |
| PHASE-15 | Portabilidade Windows e Linux verificada | COMPLETED |
| PHASE-16 | Eureka42 Branding, UX portátil e release estável | COMPLETED |
| PHASE-13 | Brain, Swarm, Arena e recursos avançados (pós-MVP) | PLANNED |
| PHASE-14 | Time Machine, Digital Twin e Learning Engine | PLANNED |
| PHASE-17 | Manutenção 1.0.x | COMPLETED |
| PHASE-18 | Chat com IA principal e orquestração em paralelo (1.1.0) | COMPLETED |
| PHASE-19 | Manutenção 1.1.x: conversa no estilo do Claude Code e ases-tar com quem faz o quê | COMPLETED |
| PHASE-20 | Manutenção 1.1.2: abertura limpa e modo explicado | COMPLETED |
| PHASE-21 | Cursor como IA do AER (1.2.0) | COMPLETED |
| PHASE-22 | Cursor seguro e verificado (1.2.1) | COMPLETED |
| PHASE-23 | /iniciar-projeto: metodologia guiada (1.3.0) | COMPLETED |
| PHASE-24 | Listas de modelos atualizadas (1.3.1) | COMPLETED |
| PHASE-25 | Lições aprendidas do ESAA e as bases do projeto (1.5.0) | COMPLETED |
| PHASE-26 | Integração com o ESAA: lições sugeridas, limites de escrita, /verificar, /metricas (1.6.0) | COMPLETED |
| PHASE-27 | ESAA: cadeia de integridade, registro de problemas e exportação (1.7.0) | COMPLETED |
| PHASE-28 | 1.8.0: atualização automática | COMPLETED |
| PHASE-29 | 1.9.0: autores atuais, Grok Build e Muse Code | COMPLETED |
| PHASE-30 | EVO-00: inventário, baseline, segurança e mapa de lacunas | COMPLETED |
| PHASE-31 | EVO-01: Provider Doctor e interoperabilidade | COMPLETED |
| PHASE-32 | EVO-02: experiência fluida no terminal | COMPLETED |
| PHASE-33 | Correções de segurança S2 e S3; Codex 0.177 | COMPLETED |
| PHASE-34 | EVO-03: Context Passport e continuidade | COMPLETED |
| PHASE-35 | EVO-04: scheduler adaptativo, DAG e orçamento | COMPLETED |
| PHASE-36 | EVO-05: Smart Merge e integração verificável | COMPLETED |
| PHASE-37 | EVO-06: Evidence Engine e revisão crítica | COMPLETED |
| PHASE-38 | EVO-07: lifecycle, skills e extensões | COMPLETED |
| PHASE-39 | EVO-08: Code Intelligence e busca contextual | COMPLETED |
| PHASE-40 | EVO-09: Council e Session Fork | COMPLETED |
| PHASE-41 | EVO-10: Mission Control | COMPLETED |
| PHASE-42 | EVO-11: hardening e release | COMPLETED |
| PHASE-43 | Pendências do DONE: catálogo e verificação visual | COMPLETED |

## Tarefas
| Tarefa | Fase | Título | Estado | Último teste | Evidência |
|---|---|---|---|---|---|
| TAR-0001 | PHASE-01 | Auditar ambiente local | COMPLETED | — | .ases/evidence/TAR-0001-environment.md |
| TAR-0002 | PHASE-01 | Monorepo TypeScript (npm workspaces) | COMPLETED | — | .ases/evidence/PHASE-01-verify.md<br>docs/ADRs/ADR-0001.md |
| TAR-0003 | PHASE-01 | Contratos de projeto | COMPLETED | — | .ases/evidence/PHASE-01-verify.md<br>packages/contracts/test/contracts.test.ts |
| TAR-0004 | PHASE-01 | Bootstrap de .ases/ | COMPLETED | — | .ases/evidence/PHASE-01-verify.md<br>test/ases-dev.test.mjs |
| TAR-0005 | PHASE-01 | Testes/CI e esqueleto PlatformAdapter | COMPLETED | — | .ases/evidence/PHASE-01-verify.md<br>packages/platform-core/test/platform.test.ts<br>.github/workflows/ci.yml |
| TAR-0006 | PHASE-02 | Schema SQLite e migrações | COMPLETED | — | .ases/evidence/PHASE-02-verify.md<br>docs/ADRs/ADR-0002.md<br>packages/persistence/test/migrations.test.ts |
| TAR-0007 | PHASE-02 | Event store transacional | COMPLETED | — | .ases/evidence/PHASE-02-verify.md<br>packages/persistence/test/store.test.ts |
| TAR-0008 | PHASE-02 | Máquina de estados de tarefa e fase | COMPLETED | — | .ases/evidence/PHASE-02-verify.md<br>packages/contracts/test/state-machine.test.ts<br>packages/persistence/test/store.test.ts |
| TAR-0009 | PHASE-02 | Exportação JSONL e recuperação | COMPLETED | — | .ases/evidence/PHASE-02-verify.md<br>packages/persistence/test/export.test.ts<br>docs/DATA.md |
| TAR-0010 | PHASE-02 | Suíte transacional multiprocesso | COMPLETED | — | .ases/evidence/PHASE-02-verify.md<br>packages/persistence/test/multiprocess.test.ts |
| TAR-0011 | PHASE-03 | CLI shell ases/ases-tar + build + marca mínima | COMPLETED | — | .ases/evidence/PHASE-03-verify.md<br>test/e2e/bins.test.mjs<br>packages/branding/test/branding.test.ts |
| TAR-0012 | PHASE-03 | Servidor IPC local (UDS / Named Pipe) | COMPLETED | — | .ases/evidence/PHASE-03-verify.md<br>packages/ipc/test/ipc.test.ts<br>docs/ADRs/ADR-0003.md |
| TAR-0013 | PHASE-03 | Cliente IPC e assinatura de eventos | COMPLETED | — | .ases/evidence/PHASE-03-verify.md<br>packages/ipc/test/ipc.test.ts<br>docs/API.md |
| TAR-0014 | PHASE-03 | Monitor somente leitura | COMPLETED | — | .ases/evidence/PHASE-03-verify.md<br>packages/ipc/test/ipc.test.ts |
| TAR-0015 | PHASE-03 | E2E com dois processos reais | COMPLETED | — | .ases/evidence/PHASE-03-verify.md<br>test/e2e/two-processes.test.mjs |
| TAR-0016 | PHASE-04 | tui-shared: tema, marca, badges, painéis, ajuda | COMPLETED | — | .ases/evidence/PHASE-04-verify.md<br>packages/tui-shared/test/tui-shared.test.tsx<br>docs/ADRs/ADR-0011.md |
| TAR-0017 | PHASE-04 | ases: home + sessão TUI | COMPLETED | — | .ases/evidence/PHASE-04-verify.md<br>apps/ases-cli/test/tui.test.tsx<br>test/e2e/pty.test.mjs |
| TAR-0018 | PHASE-04 | ases-tar: overview + eventos ao vivo | COMPLETED | — | .ases/evidence/PHASE-04-verify.md<br>apps/ases-tar/test/tui.test.tsx<br>apps/ases-tar/test/projection.test.ts |
| TAR-0019 | PHASE-04 | ases-tar: detalhe da tarefa | COMPLETED | — | .ases/evidence/PHASE-04-verify.md<br>apps/ases-tar/test/tui.test.tsx |
| TAR-0020 | PHASE-04 | Acessibilidade, larguras e smoke em pty | COMPLETED | — | .ases/evidence/PHASE-04-verify.md<br>test/e2e/pty.test.mjs<br>docs/TUI-UX.md |
| TAR-0021 | PHASE-05 | DAG de dependências | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0022 | PHASE-05 | Leases com fencing e scheduler | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0023 | PHASE-05 | Git worktree por tarefa/attempt | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0024 | PHASE-05 | Fila de merge serializada | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0025 | PHASE-05 | Concorrência e recuperação do scheduler | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0026 | PHASE-05 | Evidências no banco e corte do .ases/ interino | COMPLETED | — | .ases/evidence/PHASE-05-verify.md |
| TAR-0027 | PHASE-06 | Contratos do provider-sdk (AgentProvider v1) | COMPLETED | — | docs/ADRs/ADR-0012.md<br>.ases/evidence/PHASE-06-verify.md |
| TAR-0028 | PHASE-06 | Simulador determinístico SIMULATED | COMPLETED | — | packages/provider-simulator/test/simulator.test.ts<br>.ases/evidence/PHASE-06-verify.md |
| TAR-0029 | PHASE-06 | Normalização de streams NDJSON | COMPLETED | — | packages/provider-sdk/test/stream.test.ts<br>.ases/evidence/PHASE-06-verify.md |
| TAR-0030 | PHASE-06 | Ciclo de vida do worker: spawn, timeout, cancelamento e árvore de processos | COMPLETED | — | packages/scheduler/test/worker.test.ts<br>packages/platform-core/test/process.test.ts<br>.ases/evidence/PHASE-06-verify.md |
| TAR-0031 | PHASE-06 | /run e /cancel ponta a ponta com ases-tar | COMPLETED | — | test/e2e/run.test.mjs<br>.ases/evidence/PHASE-06-verify.md<br>.ases/evidence/PHASE-06-verify.md |
| TAR-0032 | PHASE-07 | Pesquisa de flags e termos atuais (Claude Code, Codex) | COMPLETED | — | docs/PROVIDERS_PESQUISA.md |
| TAR-0033 | PHASE-07 | Adapter Claude Code (claude -p, stream-json) | COMPLETED | — | packages/provider-claude/test/claude.test.ts<br>.ases/evidence/PHASE-07-verify.md |
| TAR-0034 | PHASE-07 | Adapter Codex (codex exec --json) | COMPLETED | — | packages/provider-codex/test/codex.test.ts<br>.ases/evidence/PHASE-07-verify.md |
| TAR-0035 | PHASE-07 | Smoke opt-in com consentimento e transcript redigido | COMPLETED | — | .ases/evidence/TAR-0035-smoke-real.md |
| TAR-0036 | PHASE-07 | Matriz de limitações e doctor VERIFIED/SIMULATED/UNKNOWN | COMPLETED | — | docs/PROVIDERS.md<br>test/e2e/providers.test.mjs<br>.ases/evidence/PHASE-07-verify.md |
| TAR-0037 | PHASE-08 | Pesquisa de flags, ACP e termos (Kimi, OpenCode, Google) | COMPLETED | — | docs/PROVIDERS_PESQUISA_PHASE08.md |
| TAR-0038 | PHASE-08 | Cliente ACP comum e adapter Kimi (kimi acp) | COMPLETED | — | .ases/evidence/PHASE-08-verify.md |
| TAR-0039 | PHASE-08 | Adapter OpenCode (opencode acp) | COMPLETED | — | .ases/evidence/PHASE-08-verify.md<br>.ases/evidence/TAR-0041-smoke-real.md |
| TAR-0040 | PHASE-08 | Adapter Google (Gemini CLI) com capability honesta | COMPLETED | — | .ases/evidence/PHASE-08-verify.md<br>.ases/evidence/TAR-0041-smoke-real.md |
| TAR-0041 | PHASE-08 | Fixtures de teste e smoke opt-in | COMPLETED | — | .ases/evidence/TAR-0041-smoke-real.md<br>.ases/evidence/TAR-0041-smoke-real.md |
| TAR-0042 | PHASE-08 | Documentação de paridade dos cinco providers | COMPLETED | — | docs/PROVIDERS.md<br>docs/ADRs/ADR-0013.md |
| TAR-0043 | PHASE-09 | Importação e verificação das fontes ASES (REQ-001..300 literais + SHA-256) | COMPLETED | — | .ases/evidence/PHASE-09-verify.md |
| TAR-0044 | PHASE-09 | Fluxo de especificação ASES-500 (entrevista por lacunas, decisões) | COMPLETED | — | .ases/evidence/PHASE-09-verify.md |
| TAR-0045 | PHASE-09 | Matriz de requisitos (aplicabilidade, estado, evidência, N/A justificado) | COMPLETED | — | .ases/evidence/PHASE-09-verify.md |
| TAR-0046 | PHASE-09 | Rastreabilidade, gates G0/G1 e mudança controlada (CHANGE) | COMPLETED | — | .ases/evidence/PHASE-09-verify.md<br>docs/ADRs/ADR-0014.md |
| TAR-0047 | PHASE-09 | QA: projeto de exemplo da entrevista a 2 fases e 3 tarefas rastreáveis | COMPLETED | — | .ases/evidence/PHASE-09-verify.md |
| TAR-0048 | PHASE-10 | Policy engine: escopos, deny-by-default, approvals por hash com escopo e validade (/approval) | COMPLETED | — | .ases/evidence/PHASE-10-verify.md<br>docs/ADRs/ADR-0015.md |
| TAR-0049 | PHASE-10 | SecretStore nativo (Keychain macOS, libsecret Linux; Windows explícito) | COMPLETED | — | .ases/evidence/PHASE-10-verify.md |
| TAR-0050 | PHASE-10 | Skill registry: discovery, frontmatter seguro, hash, preview, import por referência | COMPLETED | — | .ases/evidence/PHASE-10-verify.md |
| TAR-0051 | PHASE-10 | MCP bridge: discovery, inspeção, allowlist, health sob timeout, namespace | COMPLETED | — | .ases/evidence/PHASE-10-verify.md |
| TAR-0052 | PHASE-10 | Plugin manager: scan de supply chain, compatibilidade, instalação delegada ao CLI oficial | COMPLETED | — | .ases/evidence/PHASE-10-verify.md |
| TAR-0053 | PHASE-10 | Testes de segurança do gate (plugin inseguro, Claude-only, logs redigidos) | COMPLETED | — | .ases/evidence/PHASE-10-verify.md |
| TAR-0054 | PHASE-11 | Handoff entre providers: continuidade da worktree, HANDOFF.md e pacote de contexto com budget | COMPLETED | — | .ases/evidence/PHASE-11-verify.md<br>docs/ADRs/ADR-0016.md |
| TAR-0055 | PHASE-11 | Usage por provider com proveniência, sem somar providers (/usage) | COMPLETED | — | .ases/evidence/PHASE-11-verify.md |
| TAR-0056 | PHASE-11 | Revisão independente read-only por outro provider (/review) | COMPLETED | — | .ases/evidence/PHASE-11-verify.md |
| TAR-0057 | PHASE-11 | Recovery: /resume recupera tentativas interrompidas sem duplicar | COMPLETED | — | .ases/evidence/PHASE-11-verify.md |
| TAR-0058 | PHASE-11 | Test runs reais (/test com EXEC_TESTS) e gate de troca de provider | COMPLETED | — | .ases/evidence/PHASE-11-verify.md |
| TAR-0059 | PHASE-12 | ADR do motor residente e supervisores (launchd, systemd, Windows) | COMPLETED | — | .ases/evidence/PHASE-12-verify.md |
| TAR-0060 | PHASE-12 | Lifecycle do motor residente: start/stop/status, TUI sai sem perder tarefas | COMPLETED | — | .ases/evidence/PHASE-12-verify.md |
| TAR-0061 | PHASE-12 | Pacote npm único com os dois bins, instalação, atualização e uninstall limpos | COMPLETED | — | .ases/evidence/PHASE-12-verify.md |
| TAR-0062 | PHASE-12 | Matriz CI de OS e arquiteturas com smoke do pacote instalado (bash, zsh, PowerShell) | COMPLETED | — | .ases/evidence/PHASE-12-verify.md |
| TAR-0063 | PHASE-12 | Hardening E2E, docs por SO e auditoria do DoD (P0 sem exceção aberta) | COMPLETED | — | docs/AUDITORIA_P0.md<br>.ases/evidence/PHASE-12-verify.md |
| TAR-0064 | PHASE-12 | Fecha 5 P0 da auditoria (095, 097, 027, 171, 048) e registra as exceções aprovadas | COMPLETED | — | docs/AUDITORIA_P0.md<br>.ases/evidence/PHASE-12-verify.md |
| TAR-0065 | PHASE-15 | SecretStore Windows (Credential Manager, segredo só por stdin, falha fechado) | COMPLETED | — | .ases/evidence/PHASE-15-verify.md |
| TAR-0066 | PHASE-15 | ACL do runtime dir e do Named Pipe no Windows verificadas (icacls) | COMPLETED | — | .ases/evidence/PHASE-15-verify.md |
| TAR-0067 | PHASE-15 | Caminhos Windows: UNC, junction, letra de unidade, acentos e espaços | COMPLETED | — | .ases/evidence/PHASE-15-verify.md |
| TAR-0068 | PHASE-15 | Matriz de suporte publicada por SO/arquitetura com PASS/FAIL/NOT_RUN e doctor | COMPLETED | — | .ases/evidence/PHASE-15-verify.md |
| TAR-0069 | PHASE-15 | TUI em ConPTY/Windows Terminal ou registro NOT_RUN honesto | CANCELLED | — | docs/SUPORTE_TERMINAIS_WINDOWS.md |
| TAR-0070 | PHASE-16 | TUI em ConPTY/Windows Terminal: roteiro manual do responsável ou harness automático (vem da TAR-0069) | COMPLETED | — | test/e2e/conpty.test.mjs<br>.ases/evidence/PHASE-16-verify.md |
| TAR-0071 | PHASE-16 | Profundidade de cor: truecolor, 256 e 16 cores pelo terminal | COMPLETED | — | .ases/evidence/PHASE-16-verify.md |
| TAR-0072 | PHASE-16 | Tema de alto contraste e tema auto, com razão de contraste medida | COMPLETED | — | .ases/evidence/PHASE-16-verify.md |
| TAR-0073 | PHASE-16 | Precedência de tema e logo: CLI > projeto > global > padrão | COMPLETED | — | .ases/evidence/PHASE-16-verify.md |
| TAR-0074 | PHASE-16 | Sem animação nas TUIs (verificação automática) e larguras 40/50/80/120 nas duas TUIs | COMPLETED | — | .ases/evidence/PHASE-16-verify.md |
| TAR-0075 | PHASE-16 | Gate de release cross-platform: matriz, pacote por plataforma e notas de versão | COMPLETED | — | docs/RELEASE_NOTES_RASCUNHO.md<br>docs/RELEASE_NOTES_1.0.0.md<br>docs/MATRIZ_SUPORTE.md<br>.ases/evidence/PHASE-16-verify.md |
| TAR-0076 | PHASE-17 | Windows: providers instalados por npm (shim .cmd) executados sem shell | COMPLETED | — | .ases/evidence/PHASE-17-verify.md |
| TAR-0077 | PHASE-17 | Worktrees em paralelo: git worktree add/remove serializados por repositório | COMPLETED | — | .ases/evidence/PHASE-17-verify.md |
| TAR-0078 | PHASE-18 | Banner EUREKA42 verde, tema green, /sobre e eureka42.org | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0079 | PHASE-18 | Config chat por camadas (principal, modo, limites, revisão, teste, autorizações) | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0080 | PHASE-18 | Eventos, migração 5 e store da conversa | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0081 | PHASE-18 | Simulador de chat e múltiplos simuladores | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0082 | PHASE-18 | Parser aer-plan e atribuição explicada de IAs | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0083 | PHASE-18 | Ponto de restauração e /desfazer | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0084 | PHASE-18 | Turno de chat da principal com fila | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0085 | PHASE-18 | Execução do plano: paralelo, testes, refação, troca automática e revisão cruzada | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0086 | PHASE-18 | Comandos simples em português com aliases | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0087 | PHASE-18 | TUI de chat, menu /, plano, autorização e assistente | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0088 | PHASE-18 | ases update e /atualizar | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0089 | PHASE-18 | Bins, documentação, e2e do chat e release 1.1.0 | COMPLETED | — | .ases/evidence/PHASE-18-verify.md |
| TAR-0090 | PHASE-19 | Conversa legível, atividades ao vivo, diff do que mudou, pensando com tempo, ases-tar com IA e ação por tarefa, assistente com híbrido e teste digitado | COMPLETED | — | .ases/evidence/PHASE-19-verify.md |
| TAR-0091 | PHASE-20 | Tela limpa ao abrir, pergunta da pasta antes do logo, modo do assistente explicado | COMPLETED | — | .ases/evidence/PHASE-20-verify.md |
| TAR-0092 | PHASE-21 | Adaptador do Cursor CLI (stream-json, sandbox, shell bloqueado, modelos, login) | COMPLETED | — | .ases/evidence/PHASE-21-verify.md |
| TAR-0093 | PHASE-22 | Regra deny Shell(*) durante a execução do Cursor, acesso fora do projeto como violação, smoke real e VERIFIED | COMPLETED | — | .ases/evidence/PHASE-22-verify.md |
| TAR-0094 | PHASE-23 | /iniciar-projeto: Git, fontes, ASES-500 guiada, requisitos, ASES-300, G1 e GitHub privado | COMPLETED | — | .ases/evidence/PHASE-23-verify.md |
| TAR-0095 | PHASE-24 | Listas de modelos do /modelo: Claude 5.5, Codex GPT-6/5.6, Kimi K3.1 (IDs da CLI) | COMPLETED | — | .ases/evidence/PHASE-24-verify.md |
| TAR-0096 | PHASE-25 | Lições aprendidas (ESAA): tabela, eventos, /licao, injeção nas instruções; /sobre e README com ASES e ESAA | COMPLETED | — | .ases/evidence/PHASE-25-verify.md |
| TAR-0097 | PHASE-26 | ESAA: lições sugeridas (IA e bloqueios), limites por tipo de tarefa, verificação pelo histórico, métricas por IA | COMPLETED | — | .ases/evidence/PHASE-26-verify.md |
| TAR-0098 | PHASE-27 | ESAA: hash chain com ponto fixado, issues com sintoma/repro e correção pela principal, exportação activity.jsonl 0.4.2 | COMPLETED | — | .ases/evidence/PHASE-27-verify.md |
| TAR-0099 | PHASE-28 | Atualização automática: checagem diária ao abrir, instalação ao sair, /config atualizacao auto|avisar|off | COMPLETED | — | .ases/evidence/PHASE-28-verify.md |
| TAR-0100 | PHASE-29 | Autores atuais no /sobre e README; ESAA removido (exportação e créditos) | COMPLETED | — | docs/RELEASE_NOTES.md |
| TAR-0101 | PHASE-29 | Grok Build (ACP) e Muse Code (exec --json) como IAs, UNVERIFIED | COMPLETED | — | docs/PROVIDERS.md |
| TAR-0102 | PHASE-30 | EVR-001 inventário do HEAD | COMPLETED | — | docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md |
| TAR-0103 | PHASE-30 | EVR-002 baseline (npm run verify, simulator) | COMPLETED | — | docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md |
| TAR-0104 | PHASE-30 | EVR-003 auditoria de fronteiras e permissões | COMPLETED | — | docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md |
| TAR-0105 | PHASE-30 | EVR-004 mapa EVO/EVR para PHASE/AER-REQ | COMPLETED | — | docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md |
| TAR-0106 | PHASE-31 | S1: política ACP resolve links simbólicos antes de decidir (1.9.1) | COMPLETED | — | .ases/evidence/PHASE-31-S1-verify.md |
| TAR-0107 | PHASE-31 | EVR-005 doctor ampliado: login, protocolo, permissões e ação (ases doctor e /doctor) | COMPLETED | — | .ases/evidence/PHASE-31-EVO-01-verify.md |
| TAR-0108 | PHASE-31 | EVR-006 capacidades anunciadas no initialize e matriz por versão | COMPLETED | — | .ases/evidence/PHASE-31-EVO-01-verify.md |
| TAR-0109 | PHASE-31 | EVR-007 fixtures reais de grok e muse, muse via ACP, shell sem permissão vira violação | COMPLETED | — | .ases/evidence/PHASE-31-EVO-01-verify.md |
| TAR-0110 | PHASE-31 | EVR-008 ADR-0019 Codex App Server e sessões persistentes | COMPLETED | — | .ases/evidence/PHASE-31-EVO-01-verify.md<br>docs/ADRs/ADR-0019.md |
| TAR-0111 | PHASE-32 | EVR-009 referências @arquivo/@TAR/@REQ/@ia com autocompletar e Ctrl+K | COMPLETED | — | .ases/evidence/PHASE-32-EVO-02-r1-verify.md |
| TAR-0112 | PHASE-32 | EVR-010 fila de mensagens que sobrevive a reinício (/fila) | COMPLETED | — | .ases/evidence/PHASE-32-EVO-02-r1-verify.md |
| TAR-0113 | PHASE-32 | EVR-011 histórico persistente com busca Ctrl+R | COMPLETED | — | .ases/evidence/PHASE-32-EVO-02-r1-verify.md |
| TAR-0114 | PHASE-32 | Segunda rodada: diff por arquivo/trecho, modos, notificações e anexos | COMPLETED | — | .ases/evidence/PHASE-32-EVO-02-r2-verify.md |
| TAR-0115 | PHASE-32 | Autocompletar dos argumentos de todo /comando (chat e técnicos) | COMPLETED | — | .ases/evidence/PHASE-32-EVO-02-r1-verify.md |
| TAR-0116 | PHASE-33 | S2: segredos nunca saem pelo /sincronizar (GitHub e nuvem) | COMPLETED | — | .ases/evidence/PHASE-33-S2-S3-verify.md |
| TAR-0117 | PHASE-33 | S3: Codex sem shell, sem MCP e sem config pessoal (ADR-0020); 0.177.4 VERIFIED | COMPLETED | — | .ases/evidence/PHASE-33-S2-S3-verify.md<br>docs/ADRs/ADR-0020.md |
| TAR-0118 | PHASE-34 | EVR-013 passaporte versionado com seções e integridade | COMPLETED | — | .ases/evidence/PHASE-34-EVO-03-verify.md<br>docs/ADRs/ADR-0021.md |
| TAR-0119 | PHASE-34 | EVR-014 compactação por prioridade dentro do limite | COMPLETED | — | .ases/evidence/PHASE-34-EVO-03-verify.md |
| TAR-0120 | PHASE-34 | EVR-015 exportar/importar com validação de esquema, integridade, caminhos e segredos | COMPLETED | — | .ases/evidence/PHASE-34-EVO-03-verify.md |
| TAR-0121 | PHASE-34 | EVR-016 retomada entre IAs/máquinas e contexto desatualizado | COMPLETED | — | .ases/evidence/PHASE-34-EVO-03-verify.md |
| TAR-0122 | PHASE-35 | EVR-017 escolha de IA pelo histórico por tipo de tarefa, sem ranking por marca | COMPLETED | — | .ases/evidence/PHASE-35-EVO-04-verify.md |
| TAR-0123 | PHASE-35 | EVR-018 caminho crítico no /schedule | COMPLETED | — | .ases/evidence/PHASE-35-EVO-04-verify.md |
| TAR-0124 | PHASE-35 | EVR-019 orçamento por plano (tentativas, tokens, minutos; UNKNOWN não é zero) | COMPLETED | — | .ases/evidence/PHASE-35-EVO-04-verify.md |
| TAR-0125 | PHASE-35 | EVR-020 troca por cota respeita conta compartilhada declarada | COMPLETED | — | .ases/evidence/PHASE-35-EVO-04-verify.md |
| TAR-0126 | PHASE-36 | EVR-021 escopo de escrita e reservas (já existentes, conferidos) | COMPLETED | — | .ases/evidence/PHASE-36-EVO-05-verify.md |
| TAR-0127 | PHASE-36 | EVR-022 integração simulada em worktree à parte com base fixada | COMPLETED | — | .ases/evidence/PHASE-36-EVO-05-verify.md |
| TAR-0128 | PHASE-36 | EVR-023 gate de integração no /aceitar (conflito, testes do conjunto, base) | COMPLETED | — | .ases/evidence/PHASE-36-EVO-05-verify.md |
| TAR-0129 | PHASE-36 | EVR-024 aceite seletivo por arquivo | COMPLETED | — | .ases/evidence/PHASE-36-EVO-05-verify.md |
| TAR-0130 | PHASE-37 | EVR-025 rastreabilidade requisito até aceite, órfãos e evidência desatualizada | COMPLETED | — | .ases/evidence/PHASE-37-EVO-06-verify.md<br>.ases/evidence/PHASE-37-EVO-06-achado-proprio.md |
| TAR-0131 | PHASE-37 | EVR-026 prova do runtime ou humana; alegação da IA não conta | COMPLETED | — | .ases/evidence/PHASE-37-EVO-06-verify.md |
| TAR-0132 | PHASE-37 | EVR-027 perfis de revisão crítica com achados classificados | COMPLETED | — | .ases/evidence/PHASE-37-EVO-06-verify.md |
| TAR-0133 | PHASE-37 | EVR-028 achado crítico bloqueia o aceite até decisão humana; relatório PASS/FAIL/BLOCKED/UNKNOWN | COMPLETED | — | .ases/evidence/PHASE-37-EVO-06-verify.md |
| TAR-0134 | PHASE-38 | EVR-029 catálogo de eventos de ciclo de vida e hooks onde o runtime controla | COMPLETED | — | .ases/evidence/PHASE-38-EVO-07-verify.md |
| TAR-0135 | PHASE-38 | EVR-030 Skills: sugestão por tarefa, aplicação explícita | COMPLETED | — | .ases/evidence/PHASE-38-EVO-07-verify.md |
| TAR-0136 | PHASE-38 | EVR-031 hooks aprovados por hash, isolados, fail-closed e revogáveis | COMPLETED | — | .ases/evidence/PHASE-38-EVO-07-verify.md |
| TAR-0137 | PHASE-38 | EVR-032 catálogo comunitário opcional no eureka42.org | COMPLETED | — | .ases/evidence/PHASE-43-EVR-032-catalogo.md |
| TAR-0138 | PHASE-39 | EVR-033 índice local incremental por hash do git | COMPLETED | — | .ases/evidence/PHASE-39-EVO-08-verify.md |
| TAR-0139 | PHASE-39 | EVR-034 grafo requisito-código (extraído x manual) | COMPLETED | — | .ases/evidence/PHASE-39-EVO-08-verify.md |
| TAR-0140 | PHASE-39 | EVR-035 recuperação com citação arquivo:linha:hash e invalidação por mudança | COMPLETED | — | .ases/evidence/PHASE-39-EVO-08-verify.md |
| TAR-0141 | PHASE-39 | EVR-036 comandos de busca, símbolo, impacto e grafo; exclusão de segredos | COMPLETED | — | .ases/evidence/PHASE-39-EVO-08-verify.md |
| TAR-0142 | PHASE-40 | EVR-037 conselho com pareceres independentes por perfil | COMPLETED | — | .ases/evidence/PHASE-40-EVO-09-verify.md |
| TAR-0143 | PHASE-40 | EVR-038 moderação sem votação; decisão humana em CHANGE/ADR | COMPLETED | — | .ases/evidence/PHASE-40-EVO-09-verify.md |
| TAR-0144 | PHASE-40 | EVR-039 fork da tarefa em alternativas com mesmos requisitos e base | COMPLETED | — | .ases/evidence/PHASE-40-EVO-09-verify.md |
| TAR-0145 | PHASE-40 | EVR-040 escolha explícita, integração verificada, rejeitadas registradas | COMPLETED | — | .ases/evidence/PHASE-40-EVO-09-verify.md |
| TAR-0146 | PHASE-41 | EVR-041 monitor com filtro por IA, dependências e últimos eventos | COMPLETED | — | .ases/evidence/PHASE-41-EVO-10-verify.md |
| TAR-0147 | PHASE-41 | EVR-042 progresso por estados, replay e reconexão sem perder/duplicar | COMPLETED | — | .ases/evidence/PHASE-41-EVO-10-verify.md |
| TAR-0148 | PHASE-41 | EVR-043 artefatos de verificação visual opcionais | COMPLETED | — | .ases/evidence/PHASE-44-EVR-043-visual.md |
| TAR-0149 | PHASE-41 | EVR-044 avaliação de extensão IDE/desktop por ADR | COMPLETED | — | .ases/evidence/PHASE-41-EVO-10-verify.md |
| TAR-0150 | PHASE-42 | EVR-045 revisão de segurança de subprocessos, sandbox, IPC, injeção, merge e sync | COMPLETED | — | .ases/evidence/PHASE-42-EVO-11-hardening.md |
| TAR-0151 | PHASE-42 | EVR-046 regressão, pack/smoke, migração com backup, interrupção e replay | COMPLETED | — | .ases/evidence/PHASE-42-EVO-11-hardening.md |
| TAR-0152 | PHASE-42 | EVR-047 docs, release notes e inventário de dependências/licenças | COMPLETED | — | .ases/evidence/PHASE-42-EVO-11-hardening.md |
| TAR-0153 | PHASE-42 | EVR-048 decisão de licença pelos titulares e publicação autorizada | COMPLETED | — | .ases/evidence/PHASE-42-EVO-11-release.md |
| TAR-0154 | PHASE-43 | EVR-044 extensão do VS Code somente leitura sobre o ases-tar | COMPLETED | — | .ases/evidence/PHASE-43-EVR-044-vscode.md |

COMPLETED exige evidência ou test run aprovado (o engine recusa o contrário). NOT_RUN ≠ PASS.
