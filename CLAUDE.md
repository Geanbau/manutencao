# App de manutenção Baú Agrícola — regras para quem mexer no app

O dono (Gean) não programa: fale com ele em português simples.

## A cada mudança publicada no app
1. **Aviso de novidades (obrigatório):** acrescente uma entrada no FIM da lista `NOVIDADES` em `app.js`,
   com o número seguinte em `v` e a data do dia.
   - Conserto de erro: `{ v: N, data: 'AAAA-MM-DD', tipo: 'correcao' }` → o usuário vê só "Correções de erros".
   - Melhoria ou mudança: `tipo: 'melhoria'` e `itens` com `icone`, `titulo` (curto) e `texto` (uma frase simples,
     do ponto de vista de quem usa). Use `para: ['admin']`, `['gerente']` ou `['estoque']` quando a mudança só
     aparece para esse tipo de usuário.
   - O aviso aparece uma vez para cada pessoa, na primeira vez que ela abre o app depois da atualização.
2. **Versão dos arquivos:** aumente o `?v=` de `style.css` e `app.js` no `index.html` e no `sw.js`,
   e o nome do `CACHE` no `sw.js` (senão os celulares continuam com a versão velha guardada).
3. **APK:** só precisa de versão nova se mudar algo em `android/` (aumente `versao` e `versaoNome` em
   `android/app/build.gradle`); o GitHub monta o APK sozinho.

## Cuidados
- Nunca coloque senha, chave secreta ou o arquivo da chave do APK no repositório (ele é público).
- A chave do Supabase no `app.js` é a pública; a segurança está nas regras do banco (RLS).
