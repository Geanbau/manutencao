# Baú Agrícola — app de manutenção (celular)

App de celular para os gerentes lançarem **manutenções** e **leituras semanais**.

- O celular só grava na caixa de entrada online (`lancamentos`, no Supabase).
- O programa do computador (Baú Agrícola, botão **Sincronizar celular**) traz os lançamentos,
  confere com as regras de lá e grava no banco oficial. Também manda para o celular a lista
  de máquinas, serviços, estoque e alertas.
- Correções nunca apagam nada: viram um lançamento novo ligado ao antigo (`corrige_id`).
- A chave que aparece no código é a **pública** (publishable). O acesso aos dados é controlado
  pelo login de cada um e pelas regras do banco (cada gerente só vê e lança na sua fazenda).

## Estoque de defensivos

- Aba **Estoque**: mostra o último relatório 284 do Gerente Rural (herbicidas, inseticidas,
  fungicidas, adjuvantes), por local, com o que mudou desde o relatório anterior.
- Os relatórios ficam na tabela `estoque_defensivos_relatorios`. O app lê pela função
  `estoque_defensivos_atual()`: admin e papel `estoque` veem os 4 locais; cada gerente vê só o local da sua fazenda.
- Papel `estoque` (ex.: o pai do Gean) só enxerga a aba Estoque. O banco também bloqueia as
  tabelas de manutenção para ele (`privado.pode_manutencao()`).
- A automação do PC grava com um login próprio de papel `robo_estoque`, chamando
  `rpc/gravar_estoque_defensivos` com `{"dados": {"date": "...", "items": [...]}}`. Esse login
  não abre o app e não lê nada. A senha dele fica só no computador, nunca neste repositório.

Arquivos: `index.html`, `app.js`, `style.css`, `sw.js` (funciona sem internet), `manifest.json`, ícones.
APK Android: ao mudar algo do APK em si (ícone, nome), aumente `versao` em `android/app/build.gradle`.
Quando o GitHub publica o APK novo, os celulares com APK antigo mostram o aviso
"Tem versão nova do app" com o botão Baixar.

Ao mudar `app.js` ou `style.css`, aumente o `?v=` no `index.html` e no `sw.js` e o nome do `CACHE` no `sw.js`.
