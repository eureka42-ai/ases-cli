<!-- GERADO pelo engine do AER a partir do banco; não editar -->
# PHASE-42 — EVO-11: hardening e release

- **Estado:** RUNNING (v3)
- **Requisitos da fase** (união das tarefas): AER-REQ-295, AER-REQ-296, AER-REQ-297, AER-REQ-298

## Tarefas e dependências (DAG)
| Tarefa | Estado | Provider | Depende de | Requisitos |
|---|---|---|---|---|
| TAR-0150 — EVR-045 revisão de segurança de subprocessos, sandbox, IPC, injeção, merge e sync | COMPLETED | — | — | AER-REQ-295 |
| TAR-0151 — EVR-046 regressão, pack/smoke, migração com backup, interrupção e replay | COMPLETED | — | — | AER-REQ-296 |
| TAR-0152 — EVR-047 docs, release notes e inventário de dependências/licenças | COMPLETED | — | — | AER-REQ-297 |
| TAR-0153 — EVR-048 decisão de licença pelos titulares e publicação autorizada | PLANNED | — | — | AER-REQ-298 |

## Critérios
- **Entrada:** tarefas com requisitos ligados e dependências sem ciclo.
- **Encerramento:** todas as tarefas COMPLETED ou CANCELLED (o engine recusa concluir a fase com tarefa aberta).
