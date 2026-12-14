---
name: requisitos-verificaveis
description: Escrever e revisar critérios de aceite verificáveis, com um teste positivo e um negativo por requisito (método ASES).
---

# Requisitos verificáveis

Use quando a tarefa cria, muda ou revisa requisitos, critérios de aceite ou testes de aceite.

## Regras
1. Cada requisito tem um ID estável (por exemplo `REQ-123`) e nunca é renumerado.
2. Cada critério de aceite descreve um comportamento observável: entrada, ação e resultado esperado. Nada de "deve ser rápido" ou "deve ser seguro" sem um número ou uma condição verificável.
3. Para cada critério, escreva **um teste positivo** (o caminho que deve funcionar) e **um teste negativo** (a entrada inválida, sem permissão ou fora do limite que deve ser recusada).
4. Cite o ID do requisito no nome ou no comentário do teste, para que o grafo requisito ↔ código o encontre.
5. Um requisito só fica PASS com evidência objetiva (saída de teste, arquivo, hash). Autodeclaração não conta.
6. Se faltar informação para tornar o critério verificável, marque como pendente e diga exatamente o que falta. Não invente.

## Checklist de revisão
- [ ] O critério é observável e mensurável?
- [ ] Há teste positivo e negativo, e eles falhariam se o comportamento quebrasse?
- [ ] O teste cita o ID do requisito?
- [ ] A evidência está registrada e é reproduzível?
