# PHASE-42 / EVO-11 — Hardening e release candidate (14/12/2026)

Requisitos: AER-REQ-295 (EVR-045), 296 (EVR-046), 297 (EVR-047), 298 (EVR-048).

## EVR-045 — revisão de segurança (achados corrigidos durante as EVOs)
- Subprocessos: nenhum `shell: true` nem `exec` de string em código de produção (varredura de 14/12: só regex/SQLite); `check-boundaries` bloqueia `shell: true`. Hooks (EVO-07) com `execFile`, env sem credenciais, timeout.
- Sandbox por IA: Grok executava `ls` sem pedir permissão → `--deny Bash` + execução sem concessão vira SECURITY_VIOLATION; Codex usava MCP de plugins com shell desligado → `--ignore-user-config --disable plugins` + chamada MCP vira violação (ADR-0020). Escape de worktree por symlink → `resolvedInsideWorktree` com realpath (S1). Segredos no `/sincronizar` → `SECRET_PATTERNS` (S2).
- Prompt injection: pareceres do conselho, revisões e passaporte tratados como dados; passaporte com limite, integridade e schema (ADR-0021).
- IPC: monitor não muta (teste ipc). Merge: gate de integração + revisão crítica bloqueante (EVO-05/06).
- Evidência registrada é imutável (achado próprio em PHASE-37).

## EVR-046 — regressão e instalação
- `npm run verify` exit 0: 84 arquivos, 546 testes (8 só-Windows pulados); CI multiplataforma verde nos commits enviados.
- `node scripts/pack.mjs`: tarball 3,4 MB, 22 internos + 41 terceiros. `node scripts/pack-smoke.mjs`: versões, PATH em bash e zsh (pwsh NOT_RUN nesta máquina), doctor, `update --check`, update idempotente, fontes ASES, uninstall sem apagar dados.
- Migração com backup verificado, recusa de banco mais novo, concorrência (`packages/persistence/test/migrations.test.ts`); continuidade após interrupção (`packages/scheduler/test/continuity.test.ts`); replay do histórico (`ases-tar --history`, EVO-10).

## EVR-047 — documentação e licenças
- README, RELEASE_NOTES (seções EVO-01..10), ADR-0019..0023.
- `docs/DEPENDENCIAS.md`: terceiros MIT 39, ISC 1, MIT/CC0 1; nenhuma GPL/desconhecida. `npm audit --omit=dev`: 0 vulnerabilidades. SBOM formal e proveniência (trusted publishing) avaliados: o trusted publishing falha com "OIDC permission denied" no npm, então a publicação segue manual com autenticação do titular.

## EVR-048 — licença e publicação
Aguardando decisão dos titulares sobre a licença (hoje CC BY-NC-ND 4.0, fonte pública ≠ open source) e autorização para publicar.
