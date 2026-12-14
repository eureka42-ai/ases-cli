<!-- GERADO pelo engine do AER a partir do banco; não editar -->
# PHASE-38 — EVO-07: lifecycle, skills e extensões

- **Estado:** RUNNING (v3)
- **Requisitos da fase** (união das tarefas): AER-REQ-279, AER-REQ-280, AER-REQ-281, AER-REQ-282

## Tarefas e dependências (DAG)
| Tarefa | Estado | Provider | Depende de | Requisitos |
|---|---|---|---|---|
| TAR-0134 — EVR-029 catálogo de eventos de ciclo de vida e hooks onde o runtime controla | COMPLETED | — | — | AER-REQ-279 |
| TAR-0135 — EVR-030 Skills: sugestão por tarefa, aplicação explícita | COMPLETED | — | — | AER-REQ-280 |
| TAR-0136 — EVR-031 hooks aprovados por hash, isolados, fail-closed e revogáveis | COMPLETED | — | — | AER-REQ-281 |
| TAR-0137 — EVR-032 catálogo comunitário opcional no eureka42.org | BLOCKED | — | — | AER-REQ-282 |

## Critérios
- **Entrada:** tarefas com requisitos ligados e dependências sem ciclo.
- **Encerramento:** todas as tarefas COMPLETED ou CANCELLED (o engine recusa concluir a fase com tarefa aberta).
