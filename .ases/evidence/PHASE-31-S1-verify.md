# PHASE-31 / TAR-0106 — S1: política ACP resolve links simbólicos (1.9.1)

- **Requisitos:** AER-REQ-060 (escrita fora do worktree via symlink bloqueada), AER-REQ-164 (escrita fora das pastas permitidas negada), AER-REQ-295 (EVR-045, revisão de segurança).
- **Achado:** EVO-00, S1 (`docs/evolution/EVO-00_INVENTARIO_E_BASELINE.md`). `decidePermission` conferia caminhos só pelo texto.
- **Reprodução antes (13/12/2026, 1.9.0):** `wt/link -> ../fora`; `decidePermission({kind:'read'|'edit', locations:['wt/link/.env']}, 'WORKTREE_WRITE', wt)` → `allow: true` nos dois.
- **Correção:** `packages/provider-acp/src/index.ts`, `resolvedInsideWorktree` (realpath do componente mais fundo que existe; link quebrado vale pelo destino), usado por `decidePermission`.
- **Depois (build 1.9.1):** a mesma chamada → `allow: false, reason: path outside worktree (after resolving links)` para read e edit.
- **Teste:** `packages/provider-acp/test/acp.test.ts` › "symlinks in the worktree (PHASE-31, S1…)": link para fora (negado), arquivo novo dentro do link (negado), link quebrado para fora (negado), link para dentro (permitido), pasta nova (permitido). Pulado no Windows (criar symlink exige privilégio); junctions passam pelo mesmo `realpath`.
- **Regressão:** `npm run verify` exit 0; Test Files 75 passed, 2 skipped; Tests 492 passed, 8 skipped (só-Windows).
