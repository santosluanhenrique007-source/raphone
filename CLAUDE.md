# Notas para quem for mexer no código

- Projeto em português (nomes de variáveis, telas e mensagens). Manter assim.
- Dinheiro sempre em centavos (Int). Use `src/lib/dinheiro.ts` para converter/formatar.
- Toda mudança de estoque passa por `movimentar()` em `src/lib/estoque.ts` dentro de uma transação, para gerar histórico e impedir estoque negativo.
- Campos de tipo/status são String; os valores válidos ficam em `src/lib/constantes.ts`.
- `npm test` usa um banco separado (`prisma/test.db`), recriado a cada execução.
