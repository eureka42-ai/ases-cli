# PHASE-44 — EVR-043 verificação visual opcional (14/12/2026)

Requisito: AER-REQ-293. Decisão: ADR-0024. Aprovado pelo proprietário ("Verificação visual").

- `apps/ases-cli/src/visual.ts` + `/visual <url> [--larguras] [--trace] [--rede]`; evento `VisualCaptured`; `.ases/visual/` fora do git e da nuvem.
- `playwright-core` 1.65.2 (Apache-2.0) só como devDependency do AER; no uso real é carregado do projeto do usuário. Pacote publicado continua sem dependência gráfica.
- Isolamento: contexto novo por largura, movimento reduzido, service workers bloqueados, downloads recusados; alvo só local sem `--rede`; requisições fora da origem bloqueadas e listadas.
- `apps/ases-cli/test/visual.test.ts`: política de alvo e de requisições; captura real (Chromium do Playwright) com bloqueio de terceiro, detecção de rolagem horizontal em 390 px (correção: medir com clientWidth; innerWidth cresce no celular emulado), hash de cada arquivo, manifesto, sem sobrescrever. Pulado com aviso NOT_RUN onde não há navegador.
- Uso real: capturas do portal (catálogo) em 1280 e 390 px com trace.
- `npm run verify` exit 0: 86 arquivos, 551 testes (8 só-Windows pulados).
