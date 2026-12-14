# PHASE-43 — EVR-032 catálogo comunitário no eureka42.org (14/12/2026)

Requisito: AER-REQ-282. Decisão: ADR-0024. Aprovado pelo proprietário ("Catálogo no eureka42.org").

## Portal (eureka42-ai/eureka42 e raulgreco/eureka42, main aec5d5f, sobre o que estava no ar: 96baa32)
- `apps/web/public/aer/catalog.json` (aer-catalog/1) gerado por `apps/web/scripts/build-aer-catalog.mjs`: 2 Skills (requisitos-verificaveis, migracao-reversivel) e 1 hook BeforeMerge (bloquear-segredos), sem rede, revisão humana pendente.
- Seção "Catálogo" em /:locale/ases-cli (14 idiomas). `apps/web/app/aer-catalog.test.ts` trava hash, tamanho, origem e front matter.
- `pnpm check` exit 0 (web 81, api 241 testes; lint, format, typecheck, build, req:status). Verificação visual pela própria `/visual` (PHASE-44): pt-BR, ja-JP e home em 1280 e 390 px sem rolagem horizontal, sem erro de console, sem acesso externo.
- Publicado: Cloudflare Pages projeto eureka42, deployment c1a6511c, commit aec5d5f. `https://eureka42.org/aer/catalog.json` HTTP 200 application/json.

## AER
- `apps/ases-cli/src/catalog.ts`; `/ext catalogo`, `/ext catalogo instalar <id>`; evento `CatalogInstalled`; BeforeMerge passa `AER_BRANCHES`.
- `apps/ases-cli/test/catalog.test.ts` (fixtures = cópia do catálogo publicado): schema/origem/traversal/id/evento recusados; arquivo adulterado não grava nada; Skill instalada é descoberta para aprovação normal; nunca sobrescreve; hook entra PENDENTE e não roda; aprovado, o hook real veta token do GitHub sem mostrar o valor e deixa branch limpa passar.
- Produção: o código compilado do AER leu o catálogo em eureka42.org, conferiu os hashes contra os arquivos publicados e instalou os 3 itens num projeto temporário.
