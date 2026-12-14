# ASES CLI — Plano Mestre Complementar de Evolução (texto extraído do DOCX)

> Extraído com `textutil` em 13/12/2026; a fonte é `ASES_CLI_Plano_Mestre_Complementar.docx` nesta pasta.

ESPECIFICAÇÃO COMPLEMENTAR  /  REVISÃO 1.0
ASES CLI Plano Mestre Complementar de Evolução
Engenharia de software multiagente, continuidade universal e experiência do desenvolvedor.
Documento operacional para Claude Code e demais agentes de programação. Complementa o ASES_CLI_MD_MESTRE.md; não o substitui.
Identificação
Campo
Descrição
Projeto
Eureka42 · ASES Engineering Runtime (AER)
Repositório
https://github.com/eureka42-ai/ases-cli
Referência examinada
Branch main, README e package.json com versão 1.9.0 (13/12/2026).
Metodologias
ASES-300 e ASES-500 — Profs. Raul el Greco e Giuseppe Favato
Natureza
Proposta incremental; não representa funcionalidades já implementadas.
Execução
Fases adicionais, pequenas entregas, gates verificáveis, retomada entre LLMs.
Diretriz central
Um motor. Muitas inteligências. Engenharia de verdade. O AER deve coordenar ferramentas existentes, preservar o conhecimento do projeto e produzir evidências auditáveis, sem depender de um único fornecedor nem enfraquecer a governança humana.
Como utilizar
Coloque este arquivo no repositório, converta seu conteúdo em Markdown localmente caso o agente não consiga ler DOCX e execute o prompt da última página. O primeiro trabalho será conciliar esta proposta com o estado real do projeto, não iniciar uma reescrita.
Status: proposta para aprovação dos mantenedores. Sem alteração de código ou publicação realizada por este documento.

01  /  BASELINE E ESCOPO
Preservar antes de evoluir
A documentação analisada confirma o monorepo TypeScript/npm workspaces, Node.js >= 22.18, Git, SQLite WAL, IPC local, TUI Ink, agentes por adaptadores, worktrees, histórico de eventos, revisão cruzada, handoff, lições, métricas e metodologia ASES. O comando ases doctor já existe. Não duplicar esses recursos.
Fontes de verdade e precedência
Ler AGENTS.md, CLAUDE.md, ASES_CLI_MD_MESTRE.md, docs/ADRs, docs/REQUISITOS_AER.csv e docs/PROVIDERS.md; examinar .ases/ e os testes existentes. A versão local efetiva e as decisões aprovadas prevalecem sobre hipóteses deste documento.
Não renumerar REQ-001..REQ-300, REQ-301+ existentes, AER-REQ, PHASE, TAR ou ATT. Os identificadores EVO e EVR deste plano são provisórios; mapear para os próximos IDs livres somente após inventário e aprovação.
Não modificar fontes normativas em fontes/, nem substituir o MD Mestre. Registrar divergências em CHANGE/ADR, conforme o fluxo vigente. Preservar o contrato de configuração e os comandos existentes.
Limites arquiteturais
Manter SQLite com escritor único, eventos e projeções consistentes; node:sqlite somente em persistence. Respeitar fronteiras lint, IPC local autenticado, monitor ases-tar somente leitura, identidade visual e idiomas pt/en/es.
Sem painel web, servidor TCP obrigatório, login delegado irregular, compartilhamento de credenciais ou expansão automática de permissões. Desktop/IDE e navegador somente como opcionais, após ADR e aprovação.
Preservar macOS Apple Silicon, Windows e Linux nas arquiteturas já suportadas. Não prometer novas plataformas sem CI e evidência. Não habilitar shell arbitrário; verificar o sandbox real dos subprocessos.
Divergências a resolver no inventário
docs/ARCHITECTURE.md contém referências históricas a PHASE-05 e docs/PROVIDERS.md registra limitações antigas; README/release notes descrevem evoluções posteriores. Validar a realidade em código e testes. Codex App Server consta como experimental no contrato documentado: manter exec como fallback e só promover após validação.

02  /  MAPA DE ENTREGAS
Sequência das fases adicionais
Os rótulos EVO-00 a EVO-11 identificam esta proposta, não fases oficiais já existentes. Após a conciliação, registrar correspondência com PHASE/TAR reais. Versões de release só serão definidas pelos mantenedores após gates.
Fase
Entrega principal
Dependência
EVO-00
Inventário, baseline, segurança e mapa de lacunas
Nenhuma
EVO-01
Provider Doctor + contratos e capacidades
00
EVO-02
TUI fluida, pesquisa e direção de agentes
01
EVO-03
Context Passport, sessões e compactação
01–02
EVO-04
Scheduler adaptativo, DAG e orçamento
01, 03
EVO-05
Smart Merge e integração verificável
04
EVO-06
Evidence Engine e revisão crítica
05
EVO-07
Lifecycle, skills e extensões universais
01, 06
EVO-08
Code Intelligence e recuperação de contexto
03, 07
EVO-09
Council, Session Fork e experimentos
04–06, 08
EVO-10
Mission Control e evidências visuais
06–09
EVO-11
Hardening, compatibilidade e release
Todas
Inspiração por ferramenta
Claude Code: hooks, skills e compactação. Codex: sessões, fork e review. Kimi: portabilidade de contexto e comunicação estruturada. Grok Build: perfis e revisão crítica. OpenCode: extensibilidade e provedores. Cursor: busca contextual, regras e experiência interativa. Antigravity: gestão de agentes, artefatos e evidências visuais. Esses conceitos não pressupõem que as APIs headless exponham todos os recursos das interfaces nativas.
Regra de entrega
Cada fase tem gate próprio; cada tarefa gera requisitos, testes, evidências, handoff e revisão. Priorizar continuidade, confiabilidade e fluidez antes de adicionar interfaces. Não abrir nova fase se houver bloqueio crítico na dependência.

FASE ADICIONAL  /  EVO-00
Inventário e baseline
Dependências: Nenhuma  |  Status inicial: PROPOSTA
Áreas candidatas: AGENTS.md; docs/ADRs; scripts; .ases/; todos os pacotes
Requisitos e tarefas de implementação
EVR-001  Inventariar o HEAD, branch, status, fases, requisitos, migrations, comandos, adapters e cobertura de testes. Identificar implementado, parcial, ausente ou obsoleto; vincular cada achado a arquivo e teste.
EVR-002  Executar baseline com npm ci quando autorizado e npm run verify; preservar alterações locais. Registrar versões Node/Git, SO, comandos, saída, código de retorno e duração. Não usar agentes reais no CI.
EVR-003  Auditar fronteiras e permissões: shell dos processos filhos, escape via symlink/junction, IPC, segredos, atualização e sincronização. Separar achado confirmado de hipótese.
EVR-004  Criar mapa EVO→PHASE/TAR e EVR→AER-REQ livres, estimar dependências, documentar ADRs necessários e abrir CHANGE se houver alteração de decisão aprovada.
Validação mínima obrigatória
Executar baseline sem alterar código funcional; comparar relatório com HEAD e status inicial.
Testar reprodução de pelo menos um cenário determinístico via simulator; falhas existentes ficam registradas, não mascaradas.
Gate de aceite
Inventário revisado, plano conciliado, riscos críticos bloqueiam as fases afetadas.
Entregáveis e evidências
Relatório de baseline, mapa de IDs, registro de lacunas, ADRs propostos e handoff.
Restrição: Não assumir que a documentação histórica representa o estado real. Não limpar a árvore de trabalho nem publicar nada.

FASE ADICIONAL  /  EVO-01
Provider Doctor e interoperabilidade
Dependências: EVO-00  |  Status inicial: PROPOSTA
Áreas candidatas: provider-sdk; provider-acp; provider-claude/codex/cursor/muse; contracts; apps/ases-cli
Requisitos e tarefas de implementação
EVR-005  Ampliar ases doctor (e disponibilizar /doctor se ausente) com instalação, versão, estado de autenticação distinguindo UNKNOWN, suporte de protocolo, permissões e diagnóstico acionável; não chamar modelo sem consentimento.
EVR-006  Criar matriz de capacidades por versão: stream, cancel, resume, fork, steer, attachments, permission requests, usage, browser e skills. Negociar capacidades reais; fallback explícito quando indisponíveis.
EVR-007  Capturar fixtures redigidas de Grok Build e Muse Code em smoke opt-in; marcar VERIFIED apenas versão exata exercitada. Incluir testes de eventos finais, timeouts, fragmentação, erros auth/quota e formatos desconhecidos.
EVR-008  Avaliar Codex App Server e sessões persistentes de Claude/ACP em ADR; implementar apenas APIs oficiais estáveis e com segurança equivalente. Preservar os adapters atuais e fallback.
Validação mínima obrigatória
Falso binário/servidor ACP: mensagens partidas, eventos inesperados, cancelamento, fim sem resultado e versão fora da faixa.
Doctor offline e sem login; nenhum prompt enviado. Smoke real opcional registra consentimento, versão e evidência sem credenciais.
Gate de aceite
Matriz de capacidades confiável, testes contratuais verdes e estados UNVERIFIED/UNKNOWN nunca promovidos por suposição.
Entregáveis e evidências
Fixtures, relatório doctor, matriz docs/PROVIDERS.md, testes e decisão sobre App Server.
Restrição: Não contornar cotas, login oficial, limites de conta, termos ou flags de segurança. Bloquear funções não suportadas.

FASE ADICIONAL  /  EVO-02
Experiência fluida no terminal
Dependências: EVO-01  |  Status inicial: PROPOSTA
Áreas candidatas: apps/ases-cli; tui-shared; branding; apps/ases-tar; ipc
Requisitos e tarefas de implementação
EVR-009  Paleta pesquisável (Ctrl+K se livre), autocomplete de comandos, tarefas, requisitos e arquivos; referências @arquivo, @REQ, @tarefa, @agente resolvidas localmente, com prévia do contexto.
EVR-010  Fila de mensagens persistente e cancelável; steering durante execução somente com capability negociada; senão, checkpoint e instrução para próximo turno, sem repetir efeitos.
EVR-011  Histórico pesquisável, favoritos, sessões fixadas, foco/compacto/engenharia/debug/iniciante; manter fallback linha/ASCII e traduções pt/en/es. Notificações nativas opt-in sem conteúdo sensível.
EVR-012  Diff navegável por arquivo/hunk, indicação de aprovação e ações pendentes; anexos de imagem somente para providers compatíveis, com autorização e limites. Prévia de consumo apenas com dado disponível.
Validação mínima obrigatória
Testes Ink e PTY/ConPTY: resize, teclado, escape, Unicode/ASCII, ausência de TTY, fila após reinício e interação durante stream.
Verificar que ações do monitor são leitura; autocomplete não lê segredos, referências inválidas não escapam do projeto.
Gate de aceite
Fluxos existentes preservados; usuário conclui plano, revisão, aceite e retomada sem sair do chat; erros claros e acessibilidade no terminal.
Entregáveis e evidências
Capturas de TUI, testes de interação, catálogo de comandos e documentação de atalhos.
Restrição: Não capturar atalhos do SO de forma global; não enviar anexos automaticamente; sem efeitos duplicados.

FASE ADICIONAL  /  EVO-03
Context Passport e continuidade
Dependências: EVO-01 e 02  |  Status inicial: PROPOSTA
Áreas candidatas: project-store; persistence; contracts; provider-sdk; continuity-commands.ts; chat-session.ts
Requisitos e tarefas de implementação
EVR-013  Evoluir HANDOFF/STATUS/NEXT-STEPS para pacote versionado: estado da tarefa, requisitos, decisões, hashes/paths, commits, testes, problemas, lições aprovadas e resumo com proveniência.
EVR-014  Implementar compactação seletiva com orçamento por provider: preservar critérios de aceite, restrições, pendências, citações de arquivos e eventos. Não tratar resumo gerado como decisão aprovada.
EVR-015  Exportar/importar passaporte local com manifest, integridade, schema, limite de tamanho, validação de paths, revisão de campos e exclusão de segredos. Não importar tokens, autenticação ou permissões locais.
EVR-016  Retomar sessões nativas quando suportadas; fallback por handoff portável em troca de IA, reinício e outra máquina. Não prometer reprodução exata de memória proprietária. Distinguir contexto stale por commit/hash.
Validação mínima obrigatória
Simular quota e queda durante tarefa: outro adapter retoma do checkpoint sem reaplicar alteração; teste de crash e importação idempotente.
Rejeitar pacote adulterado, caminho traversal, ZIP bomb se compactado, segredo e schema incompatível; validar migração e rollback.
Gate de aceite
Continuidade comprovada por simulator entre dois adapters, com evidências e contexto obrigatório preservados; smoke real só opt-in.
Entregáveis e evidências
Schema do passaporte, fixtures, documentação de importação/exportação, testes de handoff.
Restrição: Segregar memória normativa, operacional, semântica e evidencial. Conteúdo importado não autoriza execução.

FASE ADICIONAL  /  EVO-04
Scheduler adaptativo e orçamento
Dependências: EVO-01 e 03  |  Status inicial: PROPOSTA
Áreas candidatas: scheduler; persistence; contracts; provider-sdk; metrics.ts
Requisitos e tarefas de implementação
EVR-017  Estender atribuição explicável com elegibilidade, capacidade, histórico por tipo de tarefa, sucesso, refação, latência e uso reportado. Em amostra pequena usar política conservadora, sem ranking fixo por marca.
EVR-018  Formalizar DAG de tarefas com dependências, contratos de entrada/saída, prioridade, caminho crítico e detecção de ciclos; manter leases, fencing, limite por conta/provider e backpressure.
EVR-019  Orçamento global e por tarefa de tempo, tentativas, tokens e custo quando realmente mensurável. UNKNOWN não é zero; separar estimativas, tokens reais e preço faturado.
EVR-020  Fallback por erro classificado com cooldown, limite de tentativas, idempotência e handoff; detectar identidade de conta/modelo compartilhada quando declarada, sem inspecionar credenciais.
Validação mínima obrigatória
Simulator: DAG cíclico, agentes indisponíveis, quota, timeout, lease expirado, restart, starvation e conta compartilhada.
Benchmark determinístico antes/depois; registrar distribuição, tempo, falhas e escolhas; comparar sem alegar ganho universal.
Gate de aceite
Nenhuma tarefa roda antes de dependências; roteamento reproduzível e explicável; orçamento e consentimento respeitados.
Entregáveis e evidências
Matriz de elegibilidade, logs de decisão, testes de scheduler, relatório de benchmark.
Restrição: Não iniciar novas contas/sessões para fugir de limites; usar quotas conforme condições oficiais.

FASE ADICIONAL  /  EVO-05
Smart Merge e integração
Dependências: EVO-04  |  Status inicial: PROPOSTA
Áreas candidatas: git-bridge; scheduler; persistence; contracts; security
Requisitos e tarefas de implementação
EVR-021  Declarar escopo de escrita e dependências; reservar recursos lógicos para reduzir colisões. Reservas são coordenação, não controle de segurança.
EVR-022  Simular merge serializado em worktree de integração com base fixada; detectar conflito Git e incompatibilidades de contrato por análise estática, typecheck e testes.
EVR-023  Adicionar gate de integração com testes do conjunto, verificação de escopo/diff, rastreabilidade e revisão independente; aceitar somente resultado válido e base ainda compatível.
EVR-024  Aceite seletivo por arquivo/hunk via fluxo explícito, nova revisão e testes; abortar merge e preservar artefatos em falha, sem sobrescrever alterações humanas.
Validação mínima obrigatória
Duas tarefas verdes isoladas, integração quebrada: bloquear aceite; testar corrida de base, conflito, patch parcial, cancelamento e recuperação de crash.
Teste de alteração proibida por symlink e rename; garantir limpeza seletiva só de worktrees criadas pelo AER.
Gate de aceite
Nenhuma entrega integrada sem gate e autorização vigente; base e hash do diff registrados; estado original íntegro em falha.
Entregáveis e evidências
Evidência de merge simulado, diff final, matriz de testes, rollback e logs.
Restrição: Worktree não é sandbox. Não executar reset destrutivo, force-push ou merge sem autorização.

FASE ADICIONAL  /  EVO-06
Evidence Engine e revisão crítica
Dependências: EVO-05  |  Status inicial: PROPOSTA
Áreas candidatas: ases-methodology; persistence; scheduler; contracts; reports.ts
Requisitos e tarefas de implementação
EVR-025  Estender rastreabilidade: requisito → decisão → fase → tarefa → commit/diff → teste → revisão → evidência → aceite. Identificar órfãos, evidência desatualizada e requisitos impactados.
EVR-026  Registrar evidências coletadas pelo runtime: comando autorizado, ambiente, código de saída, duração, hash, artefato e origem. Diferenciar alegação da IA de resultado verificado.
EVR-027  Perfis de revisão crítica: segurança, concorrência, arquitetura, performance, acessibilidade e dados. Revisores somente leitura, independentes quando possível, com achados classificados e reproduções.
EVR-028  Resolver divergências por teste/evidência e decisão humana registrada. Bloquear achados críticos não resolvidos; relatórios de conformidade ASES com PASS/FAIL/BLOCKED/UNKNOWN conforme contratos reais.
Validação mínima obrigatória
Forjar alegação de teste sem execução, alterar evidência ou commit, omitir requisito: runtime detecta e bloqueia.
Testar reviewer tentando escrever, pareceres conflitantes, decisão humana e replay da cadeia de eventos.
Gate de aceite
Cada requisito concluído tem prova ligada ao código aceito; bloqueios críticos visíveis; cadeia de integridade verificável.
Entregáveis e evidências
Matriz de rastreabilidade, relatório de revisão, evidências de testes e gate de integração.
Restrição: Hash não prova veracidade sozinho; não declarar certificação ou conformidade integral sem evidência.

FASE ADICIONAL  /  EVO-07
Lifecycle, skills e extensões
Dependências: EVO-01 e 06  |  Status inicial: PROPOSTA
Áreas candidatas: provider-sdk; security; contracts; scheduler; project-store
Requisitos e tarefas de implementação
EVR-029  Criar catálogo versionado de eventos BeforePlan, BeforeTask, BeforeToolUse, BeforeFileWrite, BeforeTest, BeforeReview, BeforeMerge, AfterTask, OnProviderFailure e OnContextLimit. Hooks determinísticos onde o runtime controla a ação; não simular interceptação não suportada.
EVR-030  Skills universais com descoberta local, seleção por tarefa, instruções SKILL.md, schema de manifesto, referências e validators; regras de diretório têm escopo e proveniência.
EVR-031  SDK de extensões com capacidades mínimas, aprovação por hash, integridade, versão/licença/compatibilidade, execução isolada e revogação. Nenhuma extensão de repositório ativa por padrão.
EVR-032  Catálogo comunitário opcional no Eureka42.org: metadados, documentação, testes e revisão; instalação explícita, sem download ou execução automática. Compatibilidade com MCP/skills oficiais somente por adaptadores aprovados.
Validação mínima obrigatória
Plugin adulterado, hook em loop, timeout, acesso proibido, tentativa de rede, regra conflitante e revogação; testar fail-closed.
Skill de exemplo sem rede para validar requisito; seleção de contexto pequena e reproduzível; verificar ausência de execução sem aprovação.
Gate de aceite
Extensão de referência funciona sob limites e pode ser removida sem quebrar o core; hooks não contornam políticas.
Entregáveis e evidências
Especificação SDK, manifesto, catálogo de eventos, exemplo e suíte de segurança.
Restrição: Sem shell arbitrário, carregamento inseguro de código ou permissões herdadas automaticamente.

FASE ADICIONAL  /  EVO-08
Code Intelligence e busca contextual
Dependências: EVO-03 e 07  |  Status inicial: PROPOSTA
Áreas candidatas: persistence; project-store; contracts; provider-sdk; apps/ases-cli
Requisitos e tarefas de implementação
EVR-033  Indexação incremental local por commit/hash: arquivos permitidos, símbolos, referências e relações de importação. Começar por busca lexical/FTS e parsers; avaliar Tree-sitter/LSP em ADR.
EVR-034  Grafo de código e requisitos: mapear módulos, interfaces, testes e evidências; diferenciar relação extraída do código de ligação manual/inferida.
EVR-035  Recuperação contextual com citações de arquivo/linha/hash, limites de tokens e invalidação por mudança. Embeddings locais opcionais após medir ganho e dependências.
EVR-036  Comandos de busca/impacto/grafo e referências @; cache por worktree/commit, política de exclusão de segredos, binários, diretórios grandes e conteúdo não autorizado.
Validação mínima obrigatória
Indexar fixture com rename, exclusão, mudança incremental, links simbólicos e segredos; validar invalidação e isolamento entre worktrees.
Benchmark de precisão/recall em consultas conhecidas, tempo, memória, tamanho e tokens; comparar busca simples e indexada.
Gate de aceite
Resultados ancorados em fontes reais, sem vazamento entre projetos; indexação opcional e desativável, sem degradação injustificada.
Entregáveis e evidências
Índice reproduzível, benchmarks, documentação de privacidade, ADR de tecnologias.
Restrição: Não transmitir código/embeddings externamente sem consentimento; respeitar escopo e orçamento.

FASE ADICIONAL  /  EVO-09
Council e Session Fork
Dependências: EVO-04 a 06 e 08  |  Status inicial: PROPOSTA
Áreas candidatas: scheduler; git-bridge; project-store; contracts; persistence
Requisitos e tarefas de implementação
EVR-037  Conselho de especialistas com pareceres independentes antes da síntese; perfis de arquiteto, segurança, dados, qualidade, performance e infraestrutura, sem vinculação fixa a fornecedor.
EVR-038  Moderador consolida concordâncias, divergências, riscos, testes propostos e custo; decisões humanas em ADR/CHANGE. Não usar votação como substituto de validação.
EVR-039  Fork de sessão baseado em checkpoint e worktree autorizada; comparar alternativas com mesmos requisitos e testes, limitar número de experimentos e orçamento.
EVR-040  Selecionar alternativa mediante aceite explícito, integração verificada e registro das rejeitadas; preservar contexto das experiências para futura auditoria.
Validação mínima obrigatória
Conselho com opiniões incompatíveis, provider indisponível e limite de orçamento; verificar independência dos pareceres iniciais.
Duas alternativas em worktrees; uma falha teste; comparar de forma justa e garantir que seleção não muda main sem aceite.
Gate de aceite
Decisão fundamentada em critérios comuns e evidências; alternativas isoladas e rastreáveis; nenhuma aprovação automática por maioria.
Entregáveis e evidências
Relatório do conselho, ADR, manifestos dos forks, resultados comparativos e handoff.
Restrição: Não multiplicar chamadas sem consentimento. Revisores não devem aprovar a própria entrega.

FASE ADICIONAL  /  EVO-10
Mission Control e evidências visuais
Dependências: EVO-06 a 09  |  Status inicial: PROPOSTA
Áreas candidatas: apps/ases-tar; tui-shared; ipc; reports; adapters opcionais
Requisitos e tarefas de implementação
EVR-041  Evoluir monitor TUI somente leitura com filtros por fase/tarefa/agente, dependências, últimos eventos, gates, métricas, pendências e links para artefatos locais.
EVR-042  Apresentar progresso por estados verificáveis, não percentuais fictícios; suportar terminal estreito, ASCII, modo linha/JSONL e reconexão sem perder/duplicar eventos.
EVR-043  Criar artefatos de verificação visual opcionais: screenshots, traces e gravações de testes em navegador isolado, com dados sintéticos e autorização de rede. Usar runner de testes controlado; não presumir browser do Antigravity via ACP.
EVR-044  Avaliar extensão IDE/desktop somente por ADR e aprovação: IPC local, monitor read-only, ações de controle por cliente autorizado separado; nenhuma dependência gráfica para o core. Não criar painel web.
Validação mínima obrigatória
Simular perda de IPC, resize, backpressure, reconexão e evento duplicado; tentar escrita via cliente monitor e confirmar rejeição.
Teste visual opt-in com aplicação fixture; redigir dados sensíveis; verificar origem/hash e acesso restrito de artefatos.
Gate de aceite
Monitor útil e somente leitura; artefatos reproduzíveis quando suportados; CLI funciona integralmente sem GUI.
Entregáveis e evidências
Capturas, traces de fixture, testes de IPC/TUI e ADR sobre integrações opcionais.
Restrição: Navegação e gravações não capturam segredos; não abrir portas de rede ou executar ações externas sem autorização.

FASE ADICIONAL  /  EVO-11
Hardening e preparação de release
Dependências: Todas  |  Status inicial: PROPOSTA
Áreas candidatas: todos os pacotes; scripts; docs; CI; distribuição
Requisitos e tarefas de implementação
EVR-045  Revisar segurança de subprocessos e sandbox por SO, credenciais, IPC, prompt injection, extensão, merge, importação, atualização e sync. Corrigir riscos críticos antes do release.
EVR-046  Executar regressão e compatibilidade multiplataforma, migração SQLite com backup e rollback, pack/smoke de instalação, upgrade de versão anterior e recuperação de interrupção.
EVR-047  Atualizar README, CHANGELOG/release notes, contratos, matriz ASES, docs de comandos, suporte e limitações. Gerar inventário de dependências/licenças; avaliar SBOM e procedência de release.
EVR-048  Submeter licença CC BY-NC-ND 4.0 à decisão dos titulares: distinguir fonte pública de open source; nenhuma relicença automática. Publicar somente com autorização humana e evidências dos gates.
Validação mínima obrigatória
npm run verify; node scripts/pack.mjs e node scripts/pack-smoke.mjs se existentes; matriz CI dos SO/arquiteturas oficialmente suportados.
Testes de rollback, interrupção, atualização adulterada, credenciais ausentes e replay do histórico; smoke real somente opt-in.
Gate de aceite
Sem falhas críticas abertas, evidências de regressão e migração, documentação consistente e aprovação explícita de release.
Entregáveis e evidências
Relatório final, matriz de suporte, artefatos verificados, notas de release e lista de limitações.
Restrição: Não alterar licença, publicar npm, enviar GitHub ou criar tag sem autorização. Não prometer suporte não testado.

03  /  CONTRATOS DE IMPLEMENTAÇÃO
Contratos e dados portáveis
Modelos conceituais abaixo: não substituir schemas existentes. Reutilizar tipos, eventos e validação do monorepo; publicar versão de contrato e migração se necessário. Campos obrigatórios e nomenclatura final serão conciliados na EVO-00.
Capacidades e evidências
type CapabilityState = "SUPPORTED" | "UNSUPPORTED" | "UNKNOWN";
interface ProviderCapabilities {
  providerId: string; version: string; contractVersion: number;
  verification: "VERIFIED" | "UNVERIFIED" | "SIMULATED";
  features: Record<string, CapabilityState>;
}
interface EvidenceRef {
  requirementIds: string[]; taskId: string; commit: string;
  kind: string; source: "runtime" | "human" | "agent-claim";
  artifactPath: string; sha256: string;
  capturedAt: string; exitCode?: number;
}
Passaporte de contexto: conteúdo mínimo
manifest.json          # schema, projeto, base commit, hashes
project-state.json     # estado derivado e referências de eventos
requirements.json      # critérios de aceite e restrições vigentes
decisions.json         # ADRs/CHANGE aprovados, proveniência
task-state.json        # TAR/ATT, dependências, checkpoint
relevant-files.json    # caminhos relativos, hashes e trechos permitidos
checks.json            # testes, evidências, bloqueios, pendências
lessons.json           # somente lições aprovadas como regras
conversation-summary.md # resumo não normativo, com fontes
integrity.sha256        # integridade do pacote, não autenticação
Regras de persistência
O banco e o event store existentes continuam sendo autoridades locais. Passaporte, relatórios e índices são representações exportáveis ou projeções derivadas. Importação não deve sobrescrever histórico nem fixar nova âncora de integridade silenciosamente. Migrar de modo transacional, fazer backup e testar restauração.
Eventos de segurança, autorização e resultado devem manter IDs de correlação, origem, versão, horário e vínculo com tarefa/attempt, conforme o contrato atual. Redigir segredos antes de persistir.

04  /  EXECUÇÃO CONTÍNUA
Protocolo de trabalho dos agentes
Antes, durante e depois de cada TAR
Passo
Ação obrigatória
1. Preparar
Ler estado real, requisito, dependências, escopo e teste de aceite. Conferir status Git e worktree; não tocar em alterações alheias.
2. Planejar
Propor pequena entrega, arquivos afetados, riscos, rollback e evidências. Registrar attempt e aprovações conforme runtime.
3. Implementar
Editar apenas escopo permitido. Reutilizar abstrações. Não afrouxar testes, políticas, tipos ou lint para obter PASS.
4. Validar
Rodar testes focados, lint/typecheck/build e regressão aplicável. Registrar comando, código de saída, artefatos e falhas reais.
5. Revisar
Inspecionar diff, limites de escrita, segurança, critérios de aceite e integração. Revisão independente quando disponível.
6. Encerrar
Atualizar requisitos, eventos, projeções, handoff e próximas tarefas via mecanismos oficiais. Aceite/merge com autorização.
7. Retomar
Se tokens ou sessão acabarem, fazer checkpoint seguro. Próximo agente confirma base e testes, retoma da primeira tarefa pendente.
Registro de continuidade
Reutilizar .ases/STATUS, HANDOFF, NEXT-STEPS, evidências e histórico no formato efetivo do projeto. Se necessário, criar docs/evolution/ para a proposta e seu mapa de fases; não editar diretamente projeções geradas, banco ou trilha de eventos.
Fase/PHASE e TAR atuais | attempt | status real
HEAD / worktree / base | arquivos modificados e hashes
Requisitos e critérios | decisões aprovadas e restrições
Testes executados e resultados | evidências e revisão
Pendências, riscos, bloqueios | próxima operação segura
Comando de retomada e quantidade de fases restantes
Definição de pronto global
Requisito rastreável; implementação pequena; testes executados com resultado registrado; revisão e gate; documentação atualizada; handoff recuperável; nenhuma violação de segurança ou mudança de escopo sem aprovação. UNKNOWN ou BLOCKED nunca equivale a PASS.

05  /  GOVERNANÇA E REFERÊNCIAS
Segurança, validação e fontes
Matriz de riscos transversais
Risco
Controle exigido
Subprocesso / filesystem
shell:false não basta; sandbox efetivo, escopo de caminhos, testes de escape, processo filho e árvore de processos.
Prompt injection
Conteúdo de repositório, saída de agente, página web e skills são dados não confiáveis; não concedem permissões.
Credenciais e contexto
Cofre nativo, ambiente restrito por provider, consentimento por destino, redação antes de logs e exportação.
Concorrência / integridade
Escritor único, transações, leases/fencing, idempotência, merge serializado, backup e recuperação.
Extensões / distribuição
Aprovação por hash, isolamento, dependências/licenças, procedência, atualização segura e rollback.
Custos / limites
Orçamentos, estados UNKNOWN, consentimento, nenhuma tentativa de burlar limites ou termos do provedor.
Referências para o agente confirmar
Repositório e MD Mestre — https://github.com/eureka42-ai/ases-cli
Claude Code — documentação — https://code.claude.com/docs
OpenAI Codex — documentação — https://developers.openai.com/codex
Antigravity — produto/documentação — https://antigravity.google
Kimi Code — documentação — https://www.kimi.com/code
Grok Build / xAI — documentação — https://docs.x.ai
OpenCode — documentação — https://opencode.ai/docs
Cursor — documentação — https://cursor.com/docs
Agent Client Protocol — https://agentclientprotocol.com
Escopo da análise: README, estrutura de diretórios, AGENTS.md, package.json, docs/ARCHITECTURE.md, docs/PROVIDERS.md e docs/RELEASE_NOTES.md. Não houve execução de código, teste real, auditoria integral ou confirmação de cada capacidade upstream. As referências externas servem à verificação de contratos na fase de implementação; não são prova de compatibilidade.

06  /  PROMPT PARA CLAUDE CODE
Instrução inicial de execução
Copie a instrução abaixo no Claude Code aberto na raiz do repositório. Se a ferramenta não ler DOCX, extraia o texto localmente (por exemplo, pandoc arquivo.docx -t markdown -o arquivo.md) e indique o Markdown correspondente. Não é necessário enviar o código a conversores externos.
Você é o agente de engenharia responsável pela evolução incremental do ASES Engineering Runtime (Eureka42). Leia integralmente este documento complementar e o ASES_CLI_MD_MESTRE.md, AGENTS.md, CLAUDE.md, ADRs, requisitos, documentação de provedores e estado real em .ases/. Preserve o trabalho existente; não reescreva o projeto.
Comece exclusivamente pela EVO-00. Inspecione o repositório, HEAD, status, fases, requisitos, testes e contratos. Identifique funcionalidades já existentes e lacunas, resolva divergências documentais e mapeie os IDs provisórios EVO/EVR para novos IDs PHASE/TAR/AER-REQ livres. Não renumere os requisitos ASES. Faça baseline e registre os bloqueios. Não apague alterações locais.
Implemente uma fase de cada vez, por tarefas pequenas, respeitando dependências, regras ASES-300/500, fronteiras do monorepo, TypeScript, IPC local e monitor somente leitura. Preserve a compatibilidade e a segurança. Se a funcionalidade já existir, teste e refine em vez de duplicar. Use contratos oficiais dos provedores; capacidades não verificadas devem permanecer indisponíveis ou UNKNOWN.
Antes de cada TAR, registre plano, requisitos e critérios de aceite. Ao implementar, execute testes reais e registre resultados, evidências, diff, revisão e gate. Use simulator e fixtures por padrão; chamadas reais, rede, instalação, credenciais, mudanças irreversíveis e publicação exigem autorização conforme política do projeto. Não faça merge, push, release ou relicenciamento sem aprovação.
Ao final de cada tarefa, atualize os mecanismos oficiais de continuidade (STATUS, HANDOFF, NEXT-STEPS, eventos e evidências). Não altere banco ou histórico fora do runtime. Ao se aproximar de limite de contexto/tokens, finalize um checkpoint seguro e informe exatamente qual operação o próximo agente deve executar. Não declare PASS para testes não rodados.
Ao concluir uma fase, apresente requisitos entregues, testes e resultados, riscos, arquivos, evidências, estado do gate, próxima fase e quantas fases faltam. Pare no gate se houver bloqueio ou aprovação humana necessária. Só prossiga após as dependências estarem validadas. No encerramento final, produza relatório de regressão, limitações e checklist de release; não publique automaticamente.
Agora execute a EVO-00 e produza o inventário verificável, o mapa de fases e o plano de implementação conciliado. Não inicie a EVO-01 antes de cumprir o gate da EVO-00.
