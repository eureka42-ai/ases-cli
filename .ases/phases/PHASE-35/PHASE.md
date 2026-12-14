<!-- GERADO pelo engine do AER a partir do banco; não editar -->
# PHASE-35 — EVO-04: scheduler adaptativo, DAG e orçamento

- **Estado:** COMPLETED (v5)
- **Requisitos da fase** (união das tarefas): AER-REQ-267, AER-REQ-268, AER-REQ-269, AER-REQ-270

## Tarefas e dependências (DAG)
| Tarefa | Estado | Provider | Depende de | Requisitos |
|---|---|---|---|---|
| TAR-0122 — EVR-017 escolha de IA pelo histórico por tipo de tarefa, sem ranking por marca | COMPLETED | — | — | AER-REQ-267 |
| TAR-0123 — EVR-018 caminho crítico no /schedule | COMPLETED | — | — | AER-REQ-268 |
| TAR-0124 — EVR-019 orçamento por plano (tentativas, tokens, minutos; UNKNOWN não é zero) | COMPLETED | — | — | AER-REQ-269 |
| TAR-0125 — EVR-020 troca por cota respeita conta compartilhada declarada | COMPLETED | — | — | AER-REQ-270 |

## Critérios
- **Entrada:** tarefas com requisitos ligados e dependências sem ciclo.
- **Encerramento:** todas as tarefas COMPLETED ou CANCELLED (o engine recusa concluir a fase com tarefa aberta).

## Relatório de conclusão
- **TAR-0122** COMPLETED: sem test run; 1 evidência(s)
- **TAR-0123** COMPLETED: sem test run; 1 evidência(s)
- **TAR-0124** COMPLETED: sem test run; 1 evidência(s)
- **TAR-0125** COMPLETED: sem test run; 1 evidência(s)
- Motivo registrado na conclusão: — (seq 1237)
