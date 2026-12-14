# ASES: tarefas e agentes (VS Code)

Painel **somente leitura** do [ASES Engineering Runtime](https://eureka42.org/pt-BR/ases-cli) dentro do VS Code:

- **Árvore de tarefas** por fase: estado de cada tarefa, qual IA está nela, requisitos e dependências.
- **Barra de status** com a contagem por estado (por exemplo `READY 3 · RUNNING 1`), nunca percentual inventado.
- **Eventos ao vivo** no painel de saída "ASES".
- Botões para abrir o **chat** (`ases`) e o **monitor** (`ases-tar`) num terminal.

## Como funciona
A extensão não fala direto com o engine nem guarda token: ela roda o `ases-tar --json` e o `ases-tar --follow --format jsonl`, o monitor do próprio ASES, que o engine só deixa **ler**. Nada no painel altera o projeto. A única ação é abrir o `ases` num terminal quando você clica.

## Requisitos
- ASES instalado: `npm install -g @eureka42-ai/aer`
- Um projeto do ASES aberto (pasta com `.ases/`) e o `ases` rodando nele: o painel conecta sozinho e reconecta se o engine reiniciar.

Idiomas: português, inglês e espanhol. Licença: CC BY-NC-ND 4.0 (ver LICENSE).
