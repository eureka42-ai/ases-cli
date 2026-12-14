# PHASE-37 / EVO-06 — primeira execução do /conformidade no próprio AER (14/12/2026)

Arquivo novo (nunca se edita evidência já registrada). Resultado: PASS 123 · FAIL 76 · BLOCKED 0 · UNKNOWN 4.

- **FAIL (adulteração de registro):** arquivos em `.ases/evidence/` editados depois de registrados como evidência — PHASE-06/07/08/09/10/11/16/18-verify.md, TAR-0041-smoke-real.md e PHASE-32-EVO-02-r1-verify.md. Este último foi editado nesta sessão (adendo da TAR-0115 acrescentado ao arquivo já registrado para TAR-0111..0113) — erro de processo. Os conteúdos originais estão no histórico do git; o histórico de eventos não é reescrito.
- **Desatualizadas (27):** arquivos de teste do projeto usados como evidência e que evoluíram com o código; não contam mais como prova, não são FAIL.
- **Regra adotada:** evidência registrada é imutável; correção ou complemento vai num arquivo novo, registrado de novo.
- Primeira versão do relatório marcava 126 FAIL porque tratava arquivo vivo como registro; separado em "adulterado" (.ases/) e "desatualizado" (arquivo do projeto).
