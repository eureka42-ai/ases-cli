# PHASE-40 / EVO-09 — Council e Session Fork (14/12/2026)

Requisitos: AER-REQ-287 (EVR-037), 288 (EVR-038), 289 (EVR-039), 290 (EVR-040).

## Entregas
- `packages/scheduler/src/council.ts`: `COUNCIL_PROFILES` (arquiteto, segurança, dados, qualidade, performance, infraestrutura — sem vínculo a fornecedor); `askReadOnly` (worktree CNS do AER, READ_ONLY, escrita descartada, consentimento exigido para IA real); `assignCouncil` (IAs diferentes por perfil quando há); `runCouncil` (pareceres em paralelo e independentes; moderação com CONCORDÂNCIAS/DIVERGÊNCIAS/RISCOS/TESTES; sem votação; relatório `.ases/council/CNS-xxxx.md`; evento `CouncilHeld` com hash). `/conselho`.
- `packages/scheduler/src/fork.ts`: `createFork` (2..3 IAs, só PLANNED/READY, alternativas com mesmos requisitos/descrição, original BLOCKED, evento `ForkCreated`), `compareFork` (estado, teste, diff, revisão), `closeFork` (cancela original e rejeitadas, branches preservadas, `ForkChosen`). `/fork`, `/fork comparar`, `/fork escolher` (escolhida passa por `simulateIntegration` antes do `mergeTask`).
- Orçamento/limites: até 6 perfis e 3 alternativas; IA real só com consentimento; o fork roda pelo `/run --consent`.

## Testes (`packages/scheduler/test/council-fork.test.ts`)
Conselho com 3 simuladores: perfis em IAs diferentes, 3 pareceres válidos, síntese, relatório com "não é votação", evento; IA real sem consentimento não responde. Fork: 1 ou 4 IAs recusados; alternativas com os mesmos requisitos e IAs; original BLOCKED; comparação; alternativa inválida recusada; escolha cancela original e rejeitada com o motivo registrado; tarefa em andamento não pode ser bifurcada.
`npm run verify` exit 0: 84 arquivos, 545 testes (8 só-Windows pulados).
