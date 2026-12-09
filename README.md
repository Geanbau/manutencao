# Baú Agrícola — app de manutenção (celular)

App de celular para os gerentes lançarem **manutenções** e **leituras semanais**.

- O celular só grava na caixa de entrada online (`lancamentos`, no Supabase).
- O programa do computador (Baú Agrícola, botão **Sincronizar celular**) traz os lançamentos,
  confere com as regras de lá e grava no banco oficial. Também manda para o celular a lista
  de máquinas, serviços, estoque e alertas.
- Correções nunca apagam nada: viram um lançamento novo ligado ao antigo (`corrige_id`).
- A chave que aparece no código é a **pública** (publishable). O acesso aos dados é controlado
  pelo login de cada um e pelas regras do banco (cada gerente só vê e lança na sua fazenda).

Arquivos: `index.html`, `app.js`, `style.css`, `sw.js` (funciona sem internet), `manifest.json`, ícones.
Ao mudar `app.js` ou `style.css`, aumente o `?v=` no `index.html` e no `sw.js` e o nome do `CACHE` no `sw.js`.
