# Notas para quem for mexer no código

- Projeto em português (nomes de variáveis, telas e mensagens). Manter assim.
- Dinheiro sempre em centavos (Int). Use `src/lib/dinheiro.ts` para converter/formatar.
- Toda mudança de estoque passa por `movimentar()` em `src/lib/estoque.ts` dentro de uma transação, para gerar histórico e impedir estoque negativo.
- Campos de tipo/status são String; os valores válidos ficam em `src/lib/constantes.ts`.
- `npm test` usa um banco separado (`prisma/test.db`), recriado a cada execução.
- Toda página e server action protegida começa com `exigirUsuario("PERMISSAO")` (`src/lib/auth.ts`). Server actions são endpoints públicos: nunca confie só no menu escondido.
- Permissões por papel ficam em `PERMISSOES` (`src/lib/constantes.ts`).
- Dados da loja vêm de `configuracaoLoja()`; não escreva "RAPHONE" fixo no código (o sistema é reaproveitado em outras lojas).
- O pacote de servidor local (`npm run empacotar:windows`) aplica as migrações sem o Prisma CLI (`servidor-local/comum.mjs`, via `node:sqlite`). Migrações novas precisam funcionar só com SQL puro.
