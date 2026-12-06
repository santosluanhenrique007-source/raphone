# RAPHONE · Sistema de gestão da loja

Sistema web para loja de celulares, eletrônicos, acessórios, roupas e perfumes.
Controla estoque (entrada e saída), vendas no balcão (PDV), clientes, fornecedores,
preços e faturamento.

## O que já funciona (MVP)

| Módulo | O que faz |
| --- | --- |
| **Painel** | Faturamento do dia e do mês, lucro bruto, ticket médio, valor do estoque, produtos com estoque baixo e últimas vendas. |
| **PDV (nova venda)** | Busca por nome, SKU, código de barras (funciona com leitor USB) ou IMEI; desconto, troco, parcelas, cliente; comprovante para imprimir. |
| **Vendas** | Lista por período, detalhe da venda, cancelamento com devolução automática ao estoque. |
| **Produtos** | Cadastro com SKU, código de barras, categoria, marca, tamanho/cor (roupas e perfumes), preço de custo e venda, margem, estoque mínimo e dados fiscais (NCM, CEST, CFOP, origem). |
| **IMEI / nº de série** | Produtos marcados com controle de IMEI exigem um IMEI por unidade na entrada e na venda; o sistema sabe qual aparelho foi vendido para quem. |
| **Estoque** | Entrada de mercadoria (com fornecedor, nº da nota e custo médio automático), saída manual (perda, defeito), ajuste de inventário e histórico completo de movimentações. |
| **Clientes e fornecedores** | Cadastro, busca e histórico de compras / entradas. |
| **Relatórios** | Faturamento, custo, lucro bruto e margem por período, por forma de pagamento, por categoria e produtos mais vendidos. |

**Ainda não implementado** (próximas etapas): emissão de NF-e / NFC-e, login de usuários
com permissões (dono x vendedor), caixa (abertura/fechamento e sangria), contas a pagar e
receber, trocas/devoluções parciais, ordem de serviço (assistência técnica) e etiquetas
com código de barras.

## Tecnologia

- [Next.js](https://nextjs.org) (React) + TypeScript, interface em Tailwind CSS
- [Prisma](https://www.prisma.io) como acesso ao banco
- SQLite em desenvolvimento; PostgreSQL recomendado em produção
- Testes das regras de estoque e vendas com Vitest

Valores em dinheiro são guardados em **centavos** (número inteiro) para não haver erro de arredondamento.

## Como rodar no computador

Requisitos: [Node.js 22](https://nodejs.org) ou mais novo.

```bash
npm install
cp .env.example .env
npx prisma migrate dev      # cria o banco
npm run db:seed             # (opcional) dados de exemplo
npm run dev                 # abre em http://localhost:3000
```

Outros comandos:

```bash
npm test          # testes automáticos
npm run lint      # checagem de tipos
npm run build     # build de produção
npm run db:studio # ver/editar o banco pelo navegador
```

## Produção

1. Crie um banco PostgreSQL (ex.: Neon, Supabase, Railway).
2. Em `prisma/schema.prisma`, troque `provider = "sqlite"` por `provider = "postgresql"`.
   Apague a pasta `prisma/migrations` e gere uma nova migração com `npx prisma migrate dev --name inicial`
   apontando para o Postgres.
3. Configure `DATABASE_URL` no servidor e rode `npm run db:deploy && npm run build && npm start`
   (ou publique na Vercel / Railway).

## Estrutura

```
prisma/schema.prisma   modelos do banco (produtos, IMEI, estoque, vendas, clientes…)
src/lib/estoque.ts     regras de entrada, saída e ajuste de estoque
src/lib/vendas.ts      regras de venda e cancelamento
src/lib/relatorios.ts  cálculos de faturamento e estoque
src/app/…              telas do sistema
tests/                 testes automáticos
```
