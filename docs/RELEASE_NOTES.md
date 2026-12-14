# AER 1.x: notas de versão

## 1.13.0 — catálogo eureka42.org, verificação visual e extensão do VS Code
- **`/ext catalogo`** lista as Skills e os hooks revisados publicados em eureka42.org; **`/ext catalogo instalar <id>`** baixa só de lá, confere o hash de cada arquivo antes de gravar e nunca sobrescreve. Nada passa a valer sozinho: a Skill segue o `/ext` de sempre e o hook entra pendente até `/hooks aprovar`. Primeiro hook do catálogo: `bloquear-segredos` (veta o merge com `.env`, chave privada ou token aparente, sem mostrar o valor).
- **`/visual http://localhost:PORTA/…`** tira capturas da sua aplicação em várias larguras (padrão 1280 e 390), num navegador isolado, avisa se a página rola para o lado ou dá erro no console, e grava em `.ases/visual/` com o hash de cada arquivo. Só endereço local, salvo `--rede`; `--trace` grava o trace. Precisa de `playwright-core` no projeto (usa o Chrome/Edge instalado).
- Hooks BeforeMerge recebem `AER_BRANCHES` (as branches que vão entrar).
- **Extensão do VS Code** (`extensions/vscode`, `.vsix`): painel somente leitura com fases, tarefas, IA de cada uma, contagem por estado na barra de status e eventos ao vivo; abre o `ases` e o `ases-tar` num terminal. Usa o próprio `ases-tar`, sem webview e sem token (ADR-0025).

## 1.12.0 — EVO-10 (PHASE-41): Mission Control
- **`ases-tar --history`:** replay do histórico inteiro (ou desde `--from-seq`), em ordem, pelo token de monitor; com `--format jsonl` serve para auditoria e scripts. Para com erro se faltar algum evento.
- **`ases-tar --agent <ia>`:** mostra só as tarefas e os eventos de uma IA (`codex` casa com `codex:modelo`), na TUI e no modo linha.
- O modo linha mostra o progresso como contagem por estado (por exemplo `COMPLETED 12 · BLOCKED 1`), nunca percentual inventado.
- Verificação visual (screenshots/traces) e extensão de IDE/desktop: decididas no ADR-0023 e ainda não feitas (exigem dependência nova e aprovação).

## 1.12.0 — EVO-09 (PHASE-40): conselho de especialistas e fork
- **`/conselho <pergunta> [--perfis arquiteto,segurança,dados,qualidade,performance,infraestrutura]`:** cada perfil é respondido por uma IA diferente (quando há), em modo somente leitura e **sem ver os outros pareceres**; depois a principal consolida concordâncias, divergências, riscos e testes. Não é votação: a decisão é sua (`/change new`). Relatório em `.ases/council/`. IA real só responde com o seu consentimento; até 6 perfis.
- **`/fork TAR-… <ia1>,<ia2>[,<ia3>]`:** a tarefa (ainda não iniciada) vira alternativas com os mesmos requisitos e a mesma base, uma por IA; a original espera BLOCKED. `/fork comparar TAR-…` mostra estado, testes, tamanho do diff e revisão de cada uma. `/fork escolher TAR-… <alternativa> [motivo]` passa a escolhida pelo gate de integração, integra só ela e cancela as outras (branches mantidas para auditoria; a escolha fica no histórico).

## 1.12.0 — EVO-08 (PHASE-39): busca e mapa do código
- **`/busca <texto>`**, **`/simbolo <nome>`**, **`/impacto <arquivo>`** (quem importa) e **`/grafo REQ-…`** (onde o requisito é citado no código × quais tarefas o cobrem). Todo resultado cita `arquivo:linha @hash`.
- **Índice local e incremental** (`/indice` mostra, `/indice apagar` remove): usa o hash que o git já calcula; arquivo que não mudou nem é lido. No próprio AER: 315 arquivos em 100 ms na primeira vez e 19 ms depois.
- Só arquivos versionados; nunca segredos, binários, arquivos acima de 1 MB nem `.ases/`. O índice fica em `.ases/index/`, fora do git e da nuvem. Nada sai da máquina (ADR-0022).

## 1.12.0 — EVO-07 (PHASE-38): hooks e skills
- **Hooks de ciclo de vida** em `.ases/hooks.json` (`aer-hooks/1`): scripts do projeto que rodam em BeforePlan, BeforeTask, BeforeTest, BeforeReview, BeforeMerge (podem **vetar**) e AfterTask, OnProviderFailure (só registram). Sempre argv, nunca shell.
- **Nada roda sem aprovação:** `/hooks` lista; `/hooks aprovar <id>` fixa o hash exato da declaração e do script; se qualquer um mudar, o hook volta a PENDENTE. `/hooks revogar <id>` desliga.
- **Fail-closed e isolado:** um hook "Before" que falha, estoura o tempo (padrão 30 s, máximo 300 s) ou nem consegue rodar veta a ação. O hook roda sem as credenciais de nenhuma IA e só pode permitir ou vetar; não muda o estado do AER.
- **Honesto sobre o que não dá para interceptar:** BeforeToolUse, BeforeFileWrite e OnContextLimit acontecem dentro das IAs e aparecem no catálogo como "não interceptável".
- **`/ext sugerir TAR-…`:** Skills já aprovadas e conferidas que combinam com a tarefa; anexar continua explícito (`--ext`).
- Catálogo comunitário no eureka42.org: **pendente** (depende de o site publicar o índice; não há download automático).

## 1.12.0 — EVO-06 (PHASE-37): motor de evidências e revisão crítica
- **`/conformidade`:** para cada requisito, as tarefas, os commits integrados, os testes rodados pelo AER, as revisões e as evidências, com o estado **PASS / FAIL / BLOCKED / UNKNOWN** e o motivo. Grava `.ases/reports/conformidade.md`.
- **Prova é do runtime ou de uma pessoa:** PASS só com teste rodado pelo AER ou evidência registrada por você (`/evidence add`). O que a IA afirma ("os testes passaram") não conta: tarefa concluída sem prova fica UNKNOWN.
- **Adulteração detectada:** evidência alterada depois de registrada (o hash não confere) ou commit integrado que sumiu do histórico viram FAIL. Requisito sem tarefa e tarefa sem requisito aparecem no relatório.
- **Revisão crítica por perfil:** `/review TAR-… <ia> --perfil segurança|concorrência|arquitetura|performance|acessibilidade|dados`. O revisor (somente leitura, independente) classifica cada achado em CRÍTICO/ALTO/MÉDIO/BAIXO com reprodução.
- **Achado crítico bloqueia o aceite:** revisão reprovada ou com achado CRÍTICO impede o `/aceitar` até você decidir: `/aceitar TAR-… --assumo-risco <motivo>` (a decisão fica no histórico).

## 1.12.0 — EVO-05 (PHASE-36): integração verificável antes do aceite
- **Gate de integração no `/aceitar`:** antes de tocar no seu projeto, o AER junta as tarefas aceitas numa worktree à parte, a partir do commit atual do seu branch, e roda o teste autorizado do projeto ali. Conflito entre tarefas ou testes do conjunto falhando recusam o aceite (nada é integrado). O resultado fica no histórico com a base e o hash do diff. Se o seu branch andar durante a checagem, o aceite pede para repetir.
- **Sem teste autorizado:** a integração é conferida só por conflito, e o `/aceitar` diz isso (nunca um "PASS" falso).
- **Aceite seletivo:** `/aceitar TAR-… --arquivos a.ts,b.ts` integra só esses arquivos da tarefa (o resto fica apenas na branch dela e é listado). Seleção por trecho dentro do arquivo ainda não existe.
- A worktree de integração é do AER e é removida no fim; o seu checkout só muda no merge final, que continua exigindo a árvore limpa.

## Ainda não publicado (PHASE-32 / EVO-02, segunda rodada): diff, modos, notificações e imagens
- **Diff navegável:** na TUI, `/diff TAR-…` (ou `/ver TAR-…`) abre a tela do diff: ↑↓ escolhe o arquivo (com +/− e o número de trechos), ←→ ou n/p percorre os trechos, linhas + em verde e − em vermelho, binários marcados. O rodapé mostra o que está pendente (`/aceitar` ou `/refazer`). No modo linha continua o texto.
- **Modos de exibição:** `/config visual normal|compacto|debug|iniciante` (config pessoal). Compacto tira as linhas de atividade das IAs; debug mostra também os eventos técnicos; iniciante deixa uma linha de dicas acima do prompt.
- **Notificações do sistema (opcional):** `/config notificações on` avisa quando um plano termina ou a principal responde depois de 30 s. Texto fixo, sem nada do projeto. macOS e Linux; no Windows o aviso fica só na TUI.
- **Imagens com `@`:** `@tela.png` anexa a imagem (até 3 por mensagem, 5 MB cada, só de dentro do projeto). Vai para o Codex (`-i`) e para os agentes ACP que anunciam suporte a imagem; nos outros, você é avisado e a imagem não sai do computador.

## 1.12.0 — EVO-04 (PHASE-35): scheduler com histórico e orçamento
- **Escolha de IA pelo histórico, por tipo de tarefa:** entre as IAs igualmente ocupadas, vence a de melhor desempenho em code, test, docs, review… (acertos suavizados, refações pesam contra). Com menos de 3 tentativas naquele tipo, a escolha é neutra. Não existe mais ordem fixa por marca. O plano explica cada escolha ("codex: melhor histórico em code (5 de 5 tentativas ok, 0 refações)").
- **Orçamento por plano:** `/config orçamento tentativas|tokens|minutos <n|off>`. Ao atingir o limite, o plano não faz nova troca, refação nem libera tarefa dependente (`BUDGET_EXCEEDED`). O resumo mostra o consumo; IA que não informa tokens aparece como **UNKNOWN**, nunca como zero.
- **Contas compartilhadas:** `/config conta <ia> <grupo>` (ex.: OpenCode usando a conta da Anthropic). Quando a cota de uma conta acaba, a troca automática não passa para outra IA da mesma conta.
- **Caminho crítico** no `/schedule`: a maior cadeia de dependências que ainda falta.

## 1.12.0 — EVO-03 (PHASE-34): passaporte de contexto
- **`/passaporte`** mostra o que seria levado; **`/passaporte exportar`** grava um arquivo em `.ases/passports/` com tarefas, critérios de aceite, decisões, lições aprovadas, problemas abertos, testes e os arquivos recentes (só caminho e hash, nunca conteúdo), além de um resumo da conversa marcado como não normativo.
- **`/passaporte importar <arquivo>`** em outra máquina ou com outra IA principal: confere integridade (SHA-256 por seção e do pacote), esquema, tamanho (até 1 MB) e caminhos (sem `..`, sem segredos). Recusa o que foi alterado depois de exportado. Aponta o que mudou desde a exportação (commit e arquivos).
- O passaporte importado **não altera o histórico nem dá permissões**: vai como contexto, uma vez, na sua próxima mensagem à IA principal.
- Compactação por prioridade para caber no limite: a conversa sai primeiro; critérios de aceite e tarefas em aberto ficam (ADR-0021).

## 1.11.1 (14/12/2026): correções de segurança S2 e S3, Codex 0.177 (PHASE-33)
- **Segredos nunca saem pelo `/sincronizar` (S2):** `.env`, `.env.*`, `.npmrc`, `.netrc`, chaves SSH (`id_rsa*`, `id_ed25519*`…), `*.pem`, `*.key`, `*.p12`, `*.pfx`, `*.keystore` e `credentials.json` não vão para o GitHub nem para a nuvem, mesmo fora do `.gitignore`. Os modelos `*.example` continuam indo. O aviso lista o que ficou de fora; se um segredo já tinha ido num envio antigo, o `ases` avisa para trocar a credencial.
- **Sem shell no Codex (S3, ADR-0020):** o Codex roda sem as ferramentas de comando, sem MCP e sem a config pessoal. O smoke real mostrou que, só com o shell desligado, o Codex 0.177.4 usava o MCP `node_repl` (dos plugins do app do ChatGPT) para rodar comandos; agora isso é impossível e, se acontecer, vira `SECURITY_VIOLATION`.
- **Codex 0.177.x volta a funcionar:** o Codex se atualiza sozinho e a 0.177.4 estava fora da faixa testada (`UNSUPPORTED_VERSION`). Faixa nova `[0.177.0, 0.178.0)`, **VERIFIED em 0.177.4**.
- **Muse:** continua UNVERIFIED. O modo gratuito (modelos locais) exige 64 GB de memória; sem conta paga, não há como capturar escrita e shell negado.

## 1.11.0 (14/12/2026): terminal mais fluido (PHASE-32 / EVO-02, primeira rodada)
- **Referências `@` no chat:** `@arquivo` anexa o conteúdo do arquivo à mensagem (até 16 KB, no máximo 5 referências), `@TAR-0001` a tarefa, `@REQ-301` o requisito e `@grok` (ou outra IA) a preferência de quem faz. Tudo é resolvido no seu computador, antes de ir para a IA, e aparece numa linha de prévia. Arquivos fora do projeto (inclusive por link simbólico), segredos (`.env`, chaves, credenciais) e binários nunca são anexados. Digitando `@`, a TUI sugere arquivos, tarefas e IAs; Tab completa.
- **Autocompletar em todo `/`:** depois do comando e de um espaço, a TUI lista as opções de cada argumento: subcomandos (`/config modo` → manual, auto, hybrid), IAs instaladas, tarefas no estado certo (`/aceitar` só as em revisão), fases, estados, lições sugeridas, problemas abertos, extensões e aprovações. ↑↓ escolhe, Tab completa, Enter completa e já executa quando não falta argumento. O menu do `/` passa a incluir também os comandos técnicos (`/task`, `/phase`, `/run`, `/req`…).
- **Ctrl+K** abre a paleta de comandos; **Ctrl+R** busca no histórico pelo que está digitado (de novo: mais antigo).
- **Histórico que sobrevive ao fechar** o `ases` (últimas 500 entradas, em `.ases/runtime/`, privado desta máquina e fora do git e da nuvem).
- **Fila que sobrevive a reinício:** mensagens enviadas que ainda não começaram a ser respondidas ficam gravadas. Ao abrir, o `ases` avisa, e `/fila` mostra, `/fila reenviar` manda e `/fila limpar` descarta. Nada é reenviado sem você pedir.
- Ficam para a segunda rodada: diff navegável por arquivo/trecho, modos compacto/debug/iniciante, notificações e anexos de imagem.

## 1.10.0 (14/12/2026): Provider Doctor e interoperabilidade (PHASE-31 / EVO-01)
- **Muse Code pelo ACP:** o `muse --help` 1.4.28 tem `muse acp`, que a documentação pública não citava. O Muse passa a usar o mesmo cliente ACP de Kimi, OpenCode, Antigravity e Grok: o AER decide cada pedido de permissão, sem shell e só na pasta da tarefa. O adapter `muse exec --json` (pacote `@aer/provider-muse`) foi removido.
- **`/modelo` para Grok e Muse:** o modelo vai na linha de comando (`grok agent -m`, `muse acp --model`), porque nenhum dos dois aceita `session/set_model`. A lista do Grok vem de `grok models`.
- **Grok VERIFIED em 1.0.112:** escrita e shell negado capturados com login (14/12/2026). A captura mostrou que o grok **roda comandos como `ls` sem pedir permissão** ao AER, e que `--disallowed-tools` não vale no modo `agent`. O AER agora passa `--deny Bash` (o próprio grok recusa o shell) e, para **qualquer** agente ACP, um shell que chega a rodar sem concessão vira `SECURITY_VIOLATION` e para a tarefa.
- **Muse:** turno completo com o provedor `echo` (sem modelo, sem custo), "não autenticado" e o erro real da conta logada sem crédito (`402 Billing verification failed`), que agora vira `BILLING_REQUIRED` e faz o chat trocar de IA em vez de parecer falta de login. Continua **UNVERIFIED** até haver crédito para capturar escrita e shell negado.
- **Extensões do ACP:** notificações de fornecedor (`_x.ai/*` do Grok) são ignoradas, como manda o protocolo, em vez de virar `UNRECOGNIZED_EVENT`.
- **Capacidades negociadas:** o AER lê o que cada agente anuncia no `initialize` (load, resume, fork, imagem…) e registra no stream (`CAPABILITIES`); a matriz está em `docs/PROVIDERS.md`. Nada disso é usado ainda (ADR-0019).
- **`ases doctor` e `/doctor`:** cada IA mostra o login (AUTHENTICATED só onde há comando oficial de status; nos ACP, UNKNOWN), o protocolo, quem decide as permissões e a ação a tomar (instalar, logar, versão fora da faixa testada). O `/doctor` dentro da sessão deixou de mandar usar o comando de fora.
- **ADR-0019:** Codex continua no `exec` (o App Server é `[experimental]` na 0.170.0); nenhuma sessão nativa é retomada nesta fase.

## 1.9.1 (13/12/2026): correção de segurança nas IAs do ACP
- **Links simbólicos (S1, AER-REQ-060/164):** a política do AER para Kimi, OpenCode, Antigravity e Grok conferia os caminhos só pelo texto. Um link simbólico dentro do projeto, apontando para fora, fazia o AER aprovar a leitura e a edição de arquivos de fora (um `.env`, por exemplo), e o agente gravava antes de o commit ser conferido. Agora o caminho real é resolvido antes da decisão, e o que sai da pasta da tarefa é negado. Links que apontam para dentro do projeto continuam funcionando.
- Achado na auditoria da EVO-00 (`docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md`). Quem usa a 1.9.0 ou anterior com essas IAs deve atualizar.
- A 1.9.0 não chegou a ser publicada no npm; a 1.9.1 traz tudo dela (Grok Build e Muse Code).

## 1.9.0 (13/12/2026): Grok Build e Muse Code
- **Grok Build (xAI), provider `grok`:** entra pelo ACP (`grok agent stdio`), com o mesmo cliente e a mesma política de permissões de Kimi, OpenCode e Antigravity: só a worktree, sem shell. O modelo é o padrão do próprio `grok`; o `/modelo` não troca. Login com SuperGrok ou X Premium+ (ou `XAI_API_KEY`), feito por você.
- **Muse Code (Meta), provider `muse`:** o Muse não fala ACP, então entra pelo modo de scripts `muse exec --json`, com o prompt por arquivo (`--prompt-file`). O sandbox do próprio Muse fica ligado e a rede dele restrita; nunca `--yolo` nem `--disable-sandbox`. `/modelo muse muse-spark-1.2` escolhe o modelo. Login pelo `muse` (navegador) ou `META_API_KEY`, feito por você.
- **Os dois estão UNVERIFIED:** foram escritos pela documentação, sem execução real com login. O formato dos eventos do `muse exec --json` não é documentado, e o adapter aceita os formatos mais prováveis. Um smoke real com cada um vai fixar a versão exata como VERIFIED.
- Cada um recebe só as suas credenciais (`XAI_`/`GROK_` e `META_API_KEY`/`MUSE_`), e nenhum recebe as dos outros.
- **`/sobre`:** mostra os autores atuais.

## 1.8.0 (27/11/2026): atualização automática
- **Atualização automática, ligada para todos:**
  - uma vez por dia, ao abrir, o `ases` consulta só o `dist-tags.latest` do pacote no npm, em segundo plano, sem atrasar a abertura; sem internet, não mostra nada;
  - se houver versão nova, avisa no chat e a instala quando você sai, com o motor já parado. Trocar os arquivos com o `ases` aberto misturaria duas versões;
  - se a instalação falhar, a versão instalada continua a mesma e o erro aparece na tela.
- **`/config atualizacao auto|avisar|off`:** fica na configuração pessoal. Com `avisar`, você instala com `/atualizar`; com `off`, o `ases` não consulta o npm sozinho.
- Quem roda do repositório (`git pull && npm run build`) não é consultado, e o CI também não (`CI` definido).
- AER-REQ-174 continua valendo: a consulta não leva nada do projeto. O npm só vê o pedido da versão.

## 1.7.0 (27/11/2026): cadeia e problemas
- **Cadeia de integridade:** cada evento passa a carregar o SHA-256 do anterior (tabela `event_chain`, também só de acréscimo). O `/verificar` refaz a cadeia e aponta o primeiro evento alterado. `/verificar fixar` guarda o elo atual na configuração pessoal, fora do projeto, e detecta até a reescrita completa do histórico. Bancos antigos ganham a cadeia ao abrir: a migração 7 roda com backup.
- **Registro de problemas** (`/problemas`, `/problema`):
  - todo bloqueio num plano (fora do limite, ou testes falhando depois de 2 refações) vira um problema, com sintoma e como reproduzir;
  - a IA principal vê os problemas abertos;
  - `/problema corrigir ISS-XXXX` pede a correção à principal;
  - `/problema resolver ISS-XXXX <como>` fecha o problema, o que só uma pessoa faz.

## 1.6.0 (27/11/2026): governança das IAs
- **Lições sugeridas:** a IA principal sugere lições num bloco `aer-licao`. O ASES também sugere quando uma tarefa é bloqueada, por sair do limite ou por testes falhando depois de 2 refações. A lição sugerida fica **PROPOSED** e só vale depois de `/licao aprovar LES-XXXX`. `/licoes` mostra as sugeridas e de onde vieram.
- **Limites de escrita por tipo de tarefa:**
  - `docs` só altera documentação;
  - `test` só altera arquivos de teste;
  - `review` não altera nada;
  - `code` e `other` continuam livres dentro da worktree.
  - Fora do limite, a tarefa vai para BLOCKED com `BOUNDARY_VIOLATION` e a lista dos arquivos, antes dos testes e da revisão. A IA principal é avisada dessa regra ao montar planos.
- **`/verificar` (`/verify`):** refaz o estado de fases, tarefas e lições a partir do histórico, confere a sequência e o hash de cada evento e aponta qualquer diferença.
- **`/metricas` (`/metrics`):** tentativas, % de acerto, refações, tempo médio e tokens de cada IA, calculados do histórico do projeto.
- A 1.5.0 não chegou a ser publicada no npm; a 1.6.0 traz tudo dela.

## 1.5.0 (26/11/2026): lições aprendidas e a base do projeto
- **Lições aprendidas:**
  - `/licao <texto>` registra uma lição. Ela entra nas instruções de **toda tarefa** e da **IA principal**, e as IAs param de repetir o mesmo erro.
  - `/licoes` lista as lições, e `/licao arquivar LES-0001` tira uma lição de uso.
  - Cada passo vira evento no histórico. O banco migra para a versão 6, com backup automático.
- **`/sobre` e README:** o ASES-300/500 é dos Profs. Raul el Greco e Giuseppe Favato. Há uma nova seção, "A base: ASES-300/500", sobre o que ele é.
- **`ases update`:** passa a pedir a versão ao registro do npm, sem usar o cache local. Antes, logo depois de uma publicação, ele dava "No matching version found".

## 1.4.0 (26/11/2026): projetos em qualquer máquina
- **Novo projeto:** na tela "Onde vamos trabalhar?", você digita o nome e o AER cria `~/Projetos Eureka42/<nome>`. Em seguida pergunta onde guardar: **só nesta máquina** (padrão), **GitHub** (repositório privado), **nuvem** ou **GitHub e nuvem**. Só aparecem as opções que funcionam nesta máquina.
- **Nuvem:** Google Drive, OneDrive, Mega, Dropbox e as demais do [rclone](https://rclone.org). O login é feito uma vez com `rclone config`; o AER nunca vê a senha. O projeto vai para `<nuvem>:Projetos Eureka42/<nome>`. **Conectar uma nuvem** (tela inicial) e **`/conectar google|onedrive|dropbox`** abrem o navegador para o login.
- **O contexto vai junto:** o projeto continua rodando numa pasta local (sincronizar a pasta ao vivo corrompe o banco). Ao sair, o AER grava uma cópia consistente do banco em `.ases/snapshot/` e envia o projeto. Na outra máquina, essa cópia é restaurada sozinha e o histórico continua de onde parou.
- **Abrir de outra máquina:** a tela inicial lista os projetos da nuvem e do GitHub (marcados com o tópico `ases-project`) e baixa o escolhido para `~/Projetos Eureka42`. A tela mostra o que está conectado (nuvem e GitHub).
- **`/sincronizar` (`/sync`):** liga GitHub, nuvem, os dois ou desliga, e envia na hora. Se faltar algo (rclone, login), diz o que fazer.
- **Aprovações pedidas pela IA:** o pedido agora aparece em `/approval` com número (APR-XXXX). Concedido, a tarefa volta sozinha para a fila e o próximo `/run` executa a operação aprovada, uma única vez.
- **Idioma da máquina:** a interface (menu do `/`, ajuda, tela inicial, seletor de modelos, cabeçalho) segue o idioma da máquina: português, inglês ou espanhol. No menu em inglês os comandos aparecem como `/model`, `/help`, `/sync`… Os comandos em português e em inglês funcionam sempre. Para fixar: `/config idioma pt|en|es|auto`. Em inglês, `/model` passa a ser o seletor de modelos (a IA principal é `/agent`).
- **Cabeçalho:** a principal aparece com o modelo em uso, ex.: `principal: google (gemini-3.8-flash-low)`. Logo abaixo, o estado da nuvem e do GitHub e se este projeto é enviado ao sair.
- **`/modelo`:** IAs não instaladas aparecem em cinza, com "(não instalada)".
- **Menu do `/`:** Enter executa a opção destacada (antes executava o texto digitado pela metade, ex.: `/mod`).
- **Projeto novo já nasce com Git** (com um primeiro commit): os planos em paralelo usam uma cópia por IA e recusavam pasta sem Git.
- **Simulador fora do trabalho real:** com uma IA real como principal, o simulador não recebe tarefas nem faz a revisão cruzada (num teste real, uma tarefa foi parar nele e outra foi "aprovada" por ele).
- **IAs instaladas fora do PATH:** o AER também procura em `~/.local/bin` e `~/.opencode/bin` (o OpenCode aparecia como não instalado).
- **Envio mais rápido e avisado:** a nuvem recebe vários arquivos ao mesmo tempo, e a saída mostra "enviando o projeto para…" enquanto envia.
- **Cores:** o "pensando…" e as atividades usavam um laranja fixo; agora seguem o tema (verde Eureka42 por padrão).
- **Testes:** o teste de pseudo-terminal declara `COLORTERM` e não depende mais do terminal de quem roda.

## 1.3.1 (25/11/2026): listas de modelos atualizadas
- **`/modelo` com as listas atuais:**
  - **Claude:** Opus 5.5, Opus 5, Sonnet 5.5, Haiku 5.5 e Fable 5.2, além dos aliases `fable`, `opus` e `sonnet`.
  - **Codex:** a linha GPT-6 (6.2 Astra, 6.2 Sol, 6.1 Sol, 6.1 Terra, 6 Astra, 6 Sol, 6 Luna, 6 Cyber) e a 5.6. A antiga linha `-codex`, desligada, não aparece.
  - **Kimi:** K3.1 Pro, K3.1 Pro Highspeed e K3, com e sem raciocínio, nos IDs da própria CLI (`kimi-code/…`). Os IDs da API não valem na CLI.
  - **Outro modelo:** continua dando para digitar o nome.

## 1.3.0 (25/11/2026): /iniciar-projeto
- **`/iniciar-projeto`:** a metodologia guiada, do zero, no próprio chat.
  1. **Preparação:** cria o Git, se faltar, e importa e confere as fontes (G0).
  2. **Entrevista ASES-500:** uma pergunta por vez, com progresso. Resposta livre = confirmada; também `/proposta`, `/na motivo` e `/pular`.
  3. **Requisitos do sistema:** `título :: critério de aceite`, que viram REQ-301+, aprovados com o seu nome.
  4. **ASES-300:** os 300 requisitos gerais, um por vez. `Enter` = se aplica, `/na motivo` = não se aplica, `/aplicar-resto` aceita os que faltam.
  5. **Fechamento:** roda o **G1** e oferece criar o repositório no **GitHub** pelo `gh`. Ele é **privado por padrão** e só é criado com `/github sim`.
  - **Retomada:** `/sair-entrevista` pausa, e `/iniciar-projeto` continua de onde parou.

## 1.2.1 (25/11/2026): Cursor seguro e verificado
- **Shell barrado antes de executar:** num teste real, o Cursor rodou `ls` mesmo com `--sandbox enabled`. Agora o AER coloca `deny: Shell(*)` no `.cursor/cli.json` só durante a execução. No teste real com a regra, o Cursor **recusou** o comando ("Command blocked by permissions configuration").
  - **O arquivo do usuário:** um `.cursor/cli.json` que já exista volta intacto, byte a byte, mesmo com erro, e antes de o trabalho ser salvo.
  - **Tentativa barrada:** fica só registrada.
  - **Shell que chegue a executar:** interrompe o agente como violação.
- **Arquivos fora do projeto:** o Cursor leu sozinho uma "skill" em `~/.claude`. Qualquer acesso dele fora da pasta do projeto agora interrompe o agente como violação.
- **Cursor VERIFIED na versão 2026.11.22:** dois testes reais (escrita, e shell barrado) viraram fixtures, sem dados pessoais.

> A 1.2.0 não deve ser usada com o Cursor: publique a 1.2.1.

## 1.2.0 (25/11/2026): Cursor
- **Nova IA: Cursor** (`cursor-agent`), pelo modo oficial sem tela (`-p --output-format stream-json`).
  - **Usos:** principal, executora de tarefas e revisora (`--mode ask`, só leitura).
  - **Modelo:** `/modelo` lista os modelos com `cursor-agent models` e aplica com `--model`.
  - **Login:** o AER confere com `cursor-agent status` e nunca faz login por você.
  - **Segurança:**
    - no modo `-p` o Cursor tem acesso ao shell, então o AER liga `--sandbox enabled`;
    - o AER nunca passa `--force`/`--yolo`;
    - **qualquer tentativa de usar o shell interrompe o agente na hora** e a tarefa falha com `SECURITY_VIOLATION`.
  - **Contrato:** veio da documentação oficial (na 1.2.1, conferido com saída real).
- **Segurança geral:** qualquer IA cujo adaptador relate uma violação é interrompida na hora (antes só falhava no fim).

## 1.1.2 (24/11/2026)
- **Abertura limpa:** ao rodar `ases`, a tela é limpa e aparece só a pergunta **"Onde vamos trabalhar?"**. Depois da escolha, a tela é limpa de novo e entram o logo e o chat.
- **`/modelo`:** escolhe o modelo de cada IA num seletor: `←` `→` escolhe a IA, `↑` `↓` o modelo, Espaço seleciona, Esc fecha. Também dá para usar `/modelo <ia> <modelo>`. O modelo escolhido vale para a principal e para as tarefas daquela IA, e fica na sua config pessoal.
  - **De onde vêm as listas:** `claude --help` (fable, opus, sonnet), `agy models` (Google) e `opencode models`. No Codex e no Kimi, você digita o nome.
  - **Como o AER aplica:** `--model` no Claude, `-m` no Codex, e `session/set_model` pelo ACP no Kimi e no Google. Modelo recusado vira erro claro (`MODEL_UNAVAILABLE`).
  - **OpenCode 2.4.1:** não troca de modelo pelo ACP. A lista aparece, e a escolha fica no `opencode.json` dele.
- **Codex numa pasta sem Git (por exemplo, a Mesa):** o Codex se recusava a rodar e o chat só mostrava "exit 1". O AER passa a enviar `--skip-git-repo-check`; o isolamento continua sendo o sandbox `-s` do AER. Quando uma IA falha, a mensagem agora traz o motivo que ela deu, sem repetir o código.
- **Planos sem Git:** numa pasta sem Git, o plano avisa antes de começar que as tarefas em paralelo precisam de Git (`git init` e um primeiro commit). A conversa com a principal continua funcionando.
- **Assistente:** a pergunta do modo diz "(escolha uma)" e explica cada opção (manual, automático, híbrido).

## 1.1.1 (24/11/2026): conversa no estilo do Claude Code e ases-tar mostrando quem faz o quê
- **Conversa:**
  - sua mensagem aparece com `>` em cinza, e a resposta da IA com `●` verde;
  - uma linha em branco separa as mensagens;
  - listas, **negrito** e blocos de código aparecem formatados, e as linhas longas quebram por palavra.
- **Enquanto a IA trabalha:**
  - cada ação aparece na hora, com `●` laranja ("Lendo src/app.ts", "Editando README.md");
  - a linha de "pensando" mostra uma palavra criativa em laranja e o tempo correndo, por exemplo `✻ Matutando… (claude · 18 s · Esc para interromper)`;
  - `Esc` interrompe a IA.
  - **Quando o relógio não corre:** ele é opcional (AER-REQ-246) e fica parado com `--no-animation`, em CI, com `TERM=dumb` e com `ASES_REDUCED_MOTION=1`.
- **O que mudou:** depois de cada edição da principal, cada arquivo aparece com `+N −M` e as linhas alteradas, em verde (+) e vermelho (−). `/desfazer` volta tudo.
- **Prompt:** fica numa caixa arredondada embaixo.
- **`ases-tar`:**
  - cada ação aparece em português e na hora: qual IA, qual tarefa e o que está fazendo;
  - a lista de tarefas mostra quem está fazendo cada uma e a última ação dela;
  - uma linha mostra o que a principal do chat está fazendo agora.
- **Sem `ases init`:** ao abrir, o `ases` pergunta **"Onde vamos trabalhar?"**, com as opções Esta pasta, **Mesa**, Escolher uma pasta… ou um projeto recente. A pasta escolhida vira projeto sozinha. O `ases-tar` aberto fora de um projeto acompanha o último projeto aberto.
- **Autorização das IAs uma vez só:**
  - o assistente pergunta uma vez se o AER pode usar as IAs instaladas, com a sua conta e cota;
  - a resposta fica **só na sua config pessoal**, e um projeto baixado nunca liga isso;
  - `/config revogar todas` desliga.
- **Assistente:** ganhou o modo **híbrido** e a opção de **digitar o seu comando de teste**, e explica por que algumas IAs não aparecem na escolha.

## 1.1.0 (24/11/2026): console de conversa com IA principal e orquestração em paralelo
- **Chat:** o `ases` abre num chat com a **IA principal** escolhida por você (`/ia`). Ela conversa, lê, planeja e edita o projeto.
  - **Restauração:** antes de cada turno o AER grava um ponto de restauração, e `/desfazer` volta.
  - **Sem Git:** o chat funciona, só o `/desfazer` fica indisponível.
- **Orquestração:** um pedido grande vira um **plano**. O ASES divide as tarefas entre as **outras** IAs, explica cada escolha e as executa **em paralelo**, cada uma numa worktree.
- **Qualidade automática:**
  - **revisão cruzada** por outra IA;
  - **troca automática** de IA em limite de cota, login expirado ou travamento (até 2 por tarefa);
  - **testes obrigatórios**: uma tarefa só fica pronta com o comando de teste passando (até 2 refações).
- **Comandos simples em português**, com alias em inglês e menu ao digitar `/`: `/ia`, `/ias`, `/plano`, `/auto`, `/tarefas`, `/ver`, `/aceitar`, `/refazer`, `/trocar`, `/desfazer`, `/parar`, `/nova`, `/config`, `/atualizar` e `/sobre`. Os comandos técnicos seguem em `/ajuda avançado`.
- **Assistente de primeiro uso** (sem IA): detecta as IAs e pergunta a principal, o modo, o limite e o comando de teste.
- **Logo:** banner **EUREKA 42** grande, em verde (`#22C55E`, tema `green`, padrão do `auto`).
- **Sobre:** `/sobre`, `ases about` e `ases-tar --about`. `eureka42.org` aparece no banner, no `--help` e no `--version`.
- **Atualização:** `ases update` e `/atualizar` instalam a versão mais nova do npm. O npm só é consultado quando você pede.
- **Segurança:**
  - uma IA real só roda com a sua autorização por sessão (`/config consentir`);
  - a principal nunca escreve em `.git`, `.ases` ou segredos;
  - nada entra no projeto sem `/aceitar`.
- **Correção:** `/aceitar` e o merge ignoram os arquivos do engine em `.ases/` ao checar se o checkout está sujo.

**Limitação conhecida:** uma tarefa que depende de outra do mesmo plano começa do HEAD e não vê as mudanças da anterior até o `/aceitar`.

## 1.0.1 (24/11/2026)
- **Correção (Windows):** os providers instalados com `npm install -g`, como `claude.cmd` e `codex.cmd`, não eram encontrados e o `ases doctor` não os mostrava como READY.
  - **Causa:** o Node não executa `.cmd` sem shell, e o AER não usa shell.
  - **Correção:** o AER lê o alvo do shim do npm (o script JS, rodado pelo Node, ou o `.exe`) e executa esse alvo direto, ainda sem shell. Qualquer outro `.cmd` continua recusado.

## 1.0.0 (TAR-0075, 24/11/2026)

**Instalar:** `npm install -g @eureka42-ai/aer`, publicado pela conta npm `eureka42-ai`. O mesmo pacote existe como `.tgz` autocontido, gerado por `node scripts/pack.mjs`, que instala sem rede.

## O que vem nesta versão
- **Dois comandos:** `ases` (TUI e comandos) e `ases-tar` (monitor somente leitura, ao vivo, por IPC local; sem servidor de rede).
- **Motor local:** event store SQLite com migrações e backup; tarefas com leases e fencing; worktree Git por tentativa; checkpoints; motor residente (`ases daemon`).
- **Providers** (consentimento por run, `/run --consent`; o AER nunca faz login):

  | Provider | Status | Versão verificada |
  |---|---|---|
  | Claude Code | VERIFIED | 2.1.330 |
  | Codex | VERIFIED | 0.170.0 |
  | Kimi | VERIFIED | 1.50.0 |
  | OpenCode | VERIFIED | 2.4.1 |
  | Google, via Antigravity CLI | VERIFIED | 1.5.13 |

  O simulador serve para testar tudo sem conta.
- **Metodologia ASES-300/500:** os 300 requisitos literais, entrevista por trilhas, decisões, CHANGE e gates G0/G1. O ASES-500 sai com o selo "PARA VALIDAÇÃO".
- **Segurança:**
  - políticas deny-by-default, com aprovações ligadas ao hash da operação;
  - registry de extensões com inspeção e compatibilidade por provider;
  - redação de segredos;
  - SecretStore nativo: Keychain no macOS, Credential Manager no Windows, Secret Service no Linux.
- **Continuidade:** handoff entre providers sem perder arquivos; `/test` real; `/review` independente; `/resume`; `/usage` por provider; `/diff` só leitura.
- **Marca Eureka42:**
  - logo em 4 modos;
  - temas teal/blue/purple/gold/mono/contrast/auto, com cor em 24/8/4 bits;
  - precedência CLI > projeto > global;
  - `NO_COLOR` e `--json` limpos.

## Plataformas
A matriz por alvo está em `docs/MATRIZ_SUPORTE.md`, gerada dos jobs reais do CI.

| Alvo | Situação |
|---|---|
| Windows x64, Linux x64 | PASS no CI (Node 22 e 24), incluindo o pacote instalado, os shells e, no Windows, a TUI num ConPTY real |
| Windows arm64, Linux arm64 | PASS no CI, **suportados** desde esta versão |
| macOS Apple Silicon | Verificado na máquina do responsável (decisão de 24/11/2026). Os jobs de macOS do CI foram cancelados na fila (NOT_RUN); o último 8/8 no CI foi o run 45304163008 |
| macOS Intel | Fora do escopo (CHANGE-0001) |

## Limitações conhecidas
- **TUI no Windows:** coberta no ConPTY/Windows Terminal (CI). O conhost antigo e o PowerShell 5.1 como host só têm o roteiro manual (`docs/SUPORTE_TERMINAIS_WINDOWS.md`).
- **Sem supervisor do SO:** reboot ou queda do motor exigem `/resume` (ADR-0017).
- **Exceções P0 aprovadas para depois desta versão** (`docs/AUDITORIA_P0.md`): 020, 025, 026, 029, 049, 082, 083, 086, 128, 174, e 230 (SMB remoto).
- **Uso de tokens:** sem dados de uso para os providers ACP; só o que cada cliente reporta é mostrado.
- **Constrained Language Mode no Windows:** o AER falha fechado (ADR-0018).

## Licença
- **AER:** CC BY-NC-ND 4.0.
- **Terceiros embutidos:** 41 pacotes MIT/ISC/CC0, com os avisos em `THIRD_PARTY_LICENSES.md` dentro do pacote.
