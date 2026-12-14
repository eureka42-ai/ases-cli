# EVO-00 — Inventário, baseline, segurança e mapa de lacunas

Plano de origem: `docs/evolution/PLANO_MESTRE_COMPLEMENTAR.md` (DOCX ao lado, SHA-256 `70622eeb0e16130c9a876afaf58827b2d1dd2712e2094e3e110a128dff921b6d`).
Executado em 13/12/2026 por Claude Code, só leitura sobre o código funcional. Nada foi publicado, nenhuma tag nova, nenhuma fase registrada no runtime.

**Estado do gate EVO-00: APROVADO pelo mantenedor em 13/12/2026** (mapa de IDs, registro das PHASE-29/30, correção do S1 antes de publicar, commit destes documentos). Texto original do gate abaixo, preservado:

> Estado do gate EVO-00: AGUARDANDO REVISÃO HUMANA. O inventário e o plano conciliado estão abaixo; o mapa de IDs (§6) só vale depois de aprovado. Um risco de severidade alta (S1, reproduzido) permite a agentes ACP ler e alterar arquivos fora do projeto através de link simbólico; ele bloqueia a promoção de providers ACP e é a primeira correção proposta da EVO-01.

## 1. EVR-001 — Inventário do HEAD

| Item | Valor real (comando ou arquivo) |
|---|---|
| Repositório / branch | `eureka42-ai/ases-cli`, `main`, HEAD `1a90b09` (= `origin/main`, tag `v1.9.0`) |
| Árvore de trabalho | limpa, exceto `MEMORIA.md` não rastreado (do usuário; não tocado) |
| Versão | `package.json` 1.9.0; `packages/contracts/src/versions.ts` app 1.9.0, protocolo 1. No npm: `@eureka42-ai/aer` 1.8.0 (1.9.0 não publicada) |
| Commits | 136 em `main` |
| Estado do runtime (cópia de `.ases/`, `/status`) | seq 971 (27/11/2026), 28 fases, 99 tarefas: 98 COMPLETED, 1 CANCELLED; PHASE-13 e PHASE-14 PLANNED |
| Requisitos ASES gerais (`/reqs`) | 300 na matriz, todos PENDING; `/gate G0` PASS (3 fontes com SHA-256 conferido) |
| Requisitos próprios (`docs/REQUISITOS_AER.csv`) | AER-REQ-001..250: 249 PROPOSED, 1 N/A (CHANGE-0001). 174 deles ligados a tarefas em `.ases/TRACEABILITY.csv` |
| Migrations SQLite | 7 (`packages/persistence/src/migrations.ts`, user_version 7) |
| ADRs | ADR-0001..0004 e 0011..0018 (`docs/ADRs/`) |
| Pacotes | 21 em `packages/` (inclui `provider-muse`, novo na 1.9.0) e 2 apps (`ases`, `ases-tar`) |
| Providers | claude, codex, kimi, opencode, google (agy), cursor: VERIFIED numa versão exata. grok, muse: UNVERIFIED (1.9.0, só pela documentação). simulator |
| Testes | 77 arquivos, 499 testes (491 passam, 8 pulados: todos só-Windows e rodam no CI) |
| CI | `.github/workflows/ci.yml`: macOS arm64, Windows x64 e arm64, Ubuntu x64 e arm64, Node 22 e 24, mais `support-matrix`. Último run em `1a90b09`: verde em todos os alvos |

## 2. EVR-002 — Baseline

| Campo | Valor |
|---|---|
| Ambiente | macOS 27.2.1 arm64, Node v22.19.0, Git 2.50.1 |
| `npm ci` | **não executado**: apagaria o `node_modules` local; usado o instalado (lockfile sincronizado na 1.9.0). Requer autorização |
| `npm run verify` (lint de fronteiras + typecheck + build + testes) | **exit 0, 31 s**. `boundaries: OK`; Test Files 75 passed, 2 skipped (77); Tests 491 passed, 8 skipped (499) |
| Testes pulados (8) | ConPTY real (4), Windows Credential Manager, DACL com icacls, shims `.cmd`, caminhos Windows (junction/UNC/subst): `it.runIf(win32)`, executados no CI Windows |
| Pacote | `node scripts/pack.mjs` → `.pack/eureka42-ai-aer-1.9.0.tgz` (3,3 MB, 23 pacotes internos, 41 de terceiros); `pack-smoke.mjs`: todos ok, pwsh NOT_RUN (não instalado) |
| Cenário determinístico (simulator) | repositório temporário: `ases init` → `/phase new` → `/task new PHASE-01 … --provider simulator` → `READY` → `/run` → `TAR-0001 ATT-0001 simulator [SIMULATED] → REVIEW: aguarda revisão humana`. Reproduzido; seq final 21 |
| Agentes reais | nenhum chamado |

## 3. EVR-003 — Auditoria de fronteiras e permissões

Confirmado = verificado no código (arquivo:linha); hipótese = precisa de teste ou execução real.

| ID | Achado | Situação | Evidência | Impacto / fase afetada |
|---|---|---|---|---|
| S1 | A política ACP (`decidePermission`) confere caminhos **só lexicamente** (`insideWorktree` normaliza texto, sem `realpath`). Um link simbólico versionado no repositório e apontando para fora faz o AER aprovar **leitura e edição** de arquivos fora da worktree. A edição é feita pelo próprio agente na hora; o `git-bridge` (`lstat`/`realpath`, `PATH_ESCAPE`) só protege o commit, quando o arquivo de fora já mudou. **Reproduzido** em 13/12/2026: `wt/link -> ../fora`, `decidePermission({kind:'read'|'edit', locations:['wt/link/.env']})` → `allow: true` nos dois. | **Confirmado (reproduzido)**, severidade alta | `packages/provider-acp/src/index.ts:21-48`; contraste com `packages/git-bridge/src/index.ts:88-111` | Leitura e alteração de arquivos fora do projeto por kimi, opencode, agy e grok, se o repositório tiver um symlink malicioso. **Bloqueia promover qualquer ACP a VERIFIED e deve ser a primeira tarefa da EVO-01** (resolver links com `realpath` antes de decidir; negar quando o destino sai da worktree) |
| S2 | `/sincronizar` para a nuvem (rclone) exclui banco, IPC, worktrees e `node_modules`, mas **não exclui `.env` nem outros arquivos de segredo** do projeto. | **Confirmado** | `apps/ases-cli/src/sync.ts:CLOUD_EXCLUDES` e a chamada `rclone sync` (linha ~124) | Segredos copiados para a nuvem do usuário sem cifra. Candidato a correção na EVO-03 (passaporte) ou já na EVO-01 |
| S3 | Codex e Muse **podem usar shell dentro do sandbox do próprio provider**; o AER não nega shell para eles (nega para Claude, ACP e Cursor). O sandbox do Muse não foi exercitado. | Confirmado (desenho documentado em `docs/PROVIDERS.md`); eficácia do sandbox do Muse = **hipótese** | `packages/provider-codex/src/index.ts:32`; `packages/provider-muse/src/index.ts` (`museArgs`) | Divergência com "sem shell arbitrário". Decidir em ADR na EVO-01 se mantém ou bloqueia |
| S4 | A atualização automática (ligada por padrão) instala `@eureka42-ai/aer@<latest>` confiando no registro e na conta npm; não há verificação de assinatura nem de procedência. | Confirmado (comportamento); risco de cadeia de suprimento = hipótese | `apps/ases-cli/src/update.ts:53-86` | Avaliar `npm provenance` / SBOM na EVO-11 |
| S5 | Pontos fortes conferidos: subprocessos com `shell:false` e argumentos em vetor; IPC por UDS `0600` / Named Pipe com tokens distintos de monitor e de controle, comparação em tempo constante; credenciais filtradas por provider (`scopedEnv`); escrita final protegida contra symlink/`..`. | Confirmado | `packages/platform-core/src/platform.ts:205-216`; `packages/ipc/src/server.ts:99,192-193`; `packages/provider-sdk/src/process.ts:CREDENTIAL_PREFIXES` | — |
| S6 | Grok Build e Muse Code foram integrados sem fixture real (1.9.0); `grok agent stdio` vem de fonte secundária. | Confirmado | `docs/PROVIDERS.md`, `GROK_VERIFIED_VERSIONS = []`, `MUSE_VERIFIED_VERSIONS = []` | EVR-007 na EVO-01 |

## 4. Divergências documentais (resolver, não mascarar)

| ID | Divergência | Proposta |
|---|---|---|
| D1 | `docs/ARCHITECTURE.md` diz "Situação: PHASE-05" e fala de PHASE-07 "em andamento"; `docs/PROVIDERS.md` tem cabeçalho de PHASE-07/08. O código está na PHASE-28 + 1.9.0. | Atualizar na EVO-01 (PROVIDERS) e EVO-11 (ARCHITECTURE) |
| D2 | `docs/REQUISITOS_AER.csv`: 249 de 250 ainda PROPOSED, embora 174 estejam ligados a tarefas COMPLETED. | Reconciliar o status pelo `TRACEABILITY.csv` e evidências, via CHANGE (não editar à mão sem regra) |
| D3 | Os 300 REQ gerais do ASES estão todos PENDING no próprio projeto do AER. | Decidir se o AER aplica a matriz a si mesmo (CHANGE); hoje a rastreabilidade real é AER-REQ → TAR |
| D4 | O runtime parou na seq 971 (27/11): a remoção do ESAA/autores e a 1.9.0 (Grok, Muse) **não têm PHASE/TAR registrados**; o código já cita "PHASE-29". | Registrar PHASE-29 retroativa pelo runtime (`/phase new`, `/task new`, evidências), após aprovação |
| D5 | PHASE-13 (Brain, Swarm, Arena) e PHASE-14 (Time Machine, Digital Twin, Learning) seguem PLANNED e se sobrepõem a EVO-09 (Council/Fork) e parte da EVO-03/08. | CHANGE para fundir ou cancelar PHASE-13/14 em favor do mapa EVO |
| D6 | O plano cita "Codex App Server experimental": confere com o comentário do adapter (`app-server [experimental] na 0.170.0`). | Mantém `exec` como fallback; ADR-0019 |
| D7 | Títulos históricos do `.ases/` ainda citam ESAA. É trilha de eventos encadeada por hash. | Não editar (o plano proíbe alterar histórico fora do runtime) |

## 5. Mapa de lacunas por fase do plano (o que já existe)

| EVO | Já existe (não duplicar) | Lacuna real |
|---|---|---|
| 01 Provider Doctor | `ases doctor [--json]` e `/doctor`; probe por provider com 12 capacidades (`Capability`), VERIFIED por versão exata, fixtures reais para 6 providers | capacidades fork/steer/attachments/browser; negociação por versão; fixtures de grok e muse; correção S1; ADR App Server |
| 02 TUI fluida | chat com fila (`enqueue` em `packages/scheduler/src/chat.ts`), `/modelo` com seletor, `ases-tar` | paleta Ctrl+K, autocomplete, referências `@arquivo/@REQ/@tarefa`, diff por hunk, histórico pesquisável |
| 03 Continuidade | `/handoff`, HANDOFF/NEXT-STEPS, checkpoints, `/resume` por lease, snapshot no `/sincronizar` | passaporte versionado export/import com manifest e integridade; compactação por provider; S2 |
| 04 Scheduler | DAG com dependências e ciclo recusado (`/dep add`), leases/fencing, `maxPerProvider`, troca automática por cota, `/metricas` | orçamento global/tarefa (hoje só orçamento de caracteres do prompt), elegibilidade explicável por histórico, benchmark |
| 05 Smart Merge | worktree por tarefa, merge `--no-ff` com árvore limpa e `merge --abort` em conflito, limites de escrita por tipo | worktree de integração com base fixada, gate de integração do conjunto, aceite por hunk |
| 06 Evidence Engine | `/evidence add` com SHA-256, `/test` real sem shell, revisão cruzada somente leitura, cadeia de integridade, `/verificar` | separar alegação da IA de resultado do runtime; perfis de revisão crítica; relatório PASS/FAIL/BLOCKED/UNKNOWN |
| 07 Extensões | registry `/ext` (Skills, MCP, plugins) com scan, aprovação por hash e compatibilidade | catálogo de eventos de lifecycle (hooks), SDK de extensões, catálogo comunitário |
| 08 Code Intelligence | — | tudo (índice FTS, grafo, busca com citação) |
| 09 Council/Fork | — (sobrepõe PHASE-13 PLANNED) | tudo |
| 10 Mission Control | `ases-tar` somente leitura (token de monitor), reconexão | filtros, estados verificáveis, evidências visuais |
| 11 Hardening | CI multiplataforma, `pack.mjs` + `pack-smoke.mjs`, migrations com backup | SBOM/procedência (S4), testes de upgrade a partir da versão anterior, decisão de licença |

## 6. EVR-004 — Mapa de IDs proposto (provisório até aprovação)

Próximos livres conferidos: PHASE-29, TAR-0100, AER-REQ-251, ADR-0019.

- **PHASE-29** (retroativa, D4): "1.9.0: autores atuais, Grok Build e Muse Code".
- **EVO-00 → PHASE-30**, EVO-01 → PHASE-31, … EVO-11 → PHASE-41 (uma fase por EVO, mesma ordem e dependências).
- **EVR-001..048 → AER-REQ-251..298** (EVR-n → AER-REQ-(250+n)).
- **Tarefas da PHASE-29**: TAR-0100 (autores atuais e remoção do ESAA), TAR-0101 (Grok Build e Muse Code).
- **Tarefas da PHASE-30**: TAR-0102 (EVR-001 inventário), TAR-0103 (EVR-002 baseline), TAR-0104 (EVR-003 auditoria), TAR-0105 (EVR-004 mapa). Evidência: este arquivo.
- **Primeira tarefa da PHASE-31 (EVO-01)**: TAR-0106, correção do S1 (AER-REQ-060, AER-REQ-164, AER-REQ-295), entregue na 1.9.1.
- **ADRs propostos**: ADR-0019 Codex App Server e sessões persistentes (EVR-008); ADR-0020 schema do Context Passport (EVR-013/015); ADR-0021 lifecycle hooks e SDK de extensões (EVR-029..031); ADR-0022 tecnologia do índice de código: FTS, Tree-sitter, LSP (EVR-033); ADR-0023 shell dentro do sandbox de Codex/Muse (S3); ADR-0024 integração opcional IDE/desktop (EVR-044).
- **CHANGEs necessários**: fundir/cancelar PHASE-13/14 (D5); reconciliar status de AER-REQ (D2); política da matriz ASES no próprio AER (D3).

## 7. Riscos que bloqueiam fases

| Risco | Bloqueia |
|---|---|
| S1 leitura e edição via symlink na política ACP (alta) | **corrigido na 1.9.1 (TAR-0106)**: `resolvedInsideWorktree` resolve links antes de decidir; teste com links reais |
| S6 grok/muse sem fixture | VERIFIED de grok/muse (EVO-01, EVR-007): precisa das CLIs instaladas, com login e consentimento |
| D4 runtime sem a 1.9.0 | abrir PHASE-30 no runtime antes de registrar a PHASE-29 |

## 8. Handoff (próxima operação segura)

- **Fase:** EVO-00 (proposta PHASE-30), tarefas TAR-0100..0103 propostas, nenhuma registrada. Status real: concluída em documento, **gate aguardando aprovação humana**.
- **Base:** `main` @ `1a90b09`; arquivos novos só em `docs/evolution/`.
- **Testes:** `npm run verify` exit 0 (491/499, 8 só-Windows); simulator reproduzido.
- **Pendências para o mantenedor:** (1) aprovar o mapa de IDs da §6; (2) autorizar o registro da PHASE-29 e da PHASE-30 pelo runtime; (3) decidir S3 e as CHANGEs D2, D3, D5; (4) autorizar `npm ci` se quiser baseline de instalação limpa.
- **Retomada:** depois da aprovação, rodar no repositório `ases --no-tui` com `/phase new …` para PHASE-29 e PHASE-30, `/task new PHASE-30 … --reqs AER-REQ-251..254`, `/evidence add TAR-0100 docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md`, e então iniciar a EVO-01 pela correção de S1.
- **Fases restantes depois da EVO-00:** 11 (EVO-01 a EVO-11).
