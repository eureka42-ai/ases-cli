# Correção — CI no Windows (14/12/2026)

A evidência `PHASE-42-EVO-11-hardening.md` afirma "CI multiplataforma verde nos commits enviados". **Isso estava errado.**

- Desde o commit 723b491 (EVO-02, anexos de imagem) o job Windows (windows-latest 22.x/24.x e windows-11-arm) falhava em
  `apps/ases-cli/test/refs.test.ts > @image attaches the path…`. Linux e macOS verdes. A 1.11.1 (59ee436) foi o último commit todo verde.
- Causa: o teste comparava com `path.join(root, 'foto.png')`, mas no Windows o tmpdir vem no formato 8.3 (`RUNNER~1`) e o código
  devolve o caminho real resolvido (`runneradmin`). O comportamento do produto está certo; a asserção estava errada.
- A 1.12.0 foi publicada com esse teste falhando no Windows. O código publicado não muda com a correção (só o teste).
- Correção: o teste compara com `realpathSync.native(...)`.
- Falha de c6a2277: instabilidade conhecida do teste multiprocesso no Windows ARM (já observada antes; passou ao rodar de novo).
- Lição: conferir o CI de cada commit antes de afirmar que está verde, e antes de publicar.
