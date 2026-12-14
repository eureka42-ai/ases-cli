---
name: migracao-reversivel
description: Criar migrações de banco de dados reversíveis, com backup antes, teste de ida e volta e sem perda de dados.
---

# Migração reversível

Use quando a tarefa altera o esquema de um banco de dados (tabelas, colunas, índices, restrições).

## Regras
1. Toda migração tem ida (**up**) e volta (**down**). Se a volta for impossível sem perder dados, diga isso no próprio arquivo e exija um backup verificado antes.
2. Nunca apague nem renomeie coluna com dados numa só etapa: crie a nova, copie, passe a usar, e só remova numa migração posterior.
3. Valores padrão e `NOT NULL` em tabela com dados: primeiro preencha, depois aplique a restrição.
4. A migração é idempotente ou protegida por versão: rodar duas vezes não quebra nem duplica.
5. SQL só com parâmetros; nunca concatene valores vindos de usuário.

## Testes obrigatórios
- Banco vazio: aplicar up.
- Banco com dados de exemplo (fictícios): aplicar up, conferir que nada se perdeu, aplicar down, conferir que voltou ao estado anterior.
- Banco numa versão mais nova que o código: o código recusa em vez de corromper.
