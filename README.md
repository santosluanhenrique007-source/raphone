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
| **Usuários e permissões** | Login com senha. **Dono**: tudo. **Gerente**: tudo menos usuários e configurações. **Vendedor**: PDV, vendas, clientes, consulta de produtos e emissão de nota, sem ver custo, lucro e relatórios. Cada venda e movimentação registra quem fez. |
| **Configuração da loja** | Nome, logo, cor, dados da empresa (CNPJ, IE, endereço), regime tributário e padrões fiscais. É o que permite usar o mesmo sistema em outras lojas. |
| **Nota fiscal** | Emissão de NFC-e (cupom) e NF-e (modelo 55) pela Focus NFe, direto do PDV ou da tela da venda; consulta de status, DANFE, XML e cancelamento. |

**Ainda não implementado** (próximas etapas): caixa (abertura/fechamento e sangria), contas a pagar e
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
npm run db:seed             # (opcional) dados de exemplo + visual da RAPHONE
npm run dev                 # abre em http://localhost:3000
```

Outros comandos:

```bash
npm test          # testes automáticos
npm run lint      # checagem de tipos
npm run build     # build de produção
npm run db:studio # ver/editar o banco pelo navegador
```

## Primeiro acesso

Ao abrir o sistema sem nenhum usuário, a tela de login pede para criar o usuário do **dono**.
Depois disso, o dono cadastra os demais em **Usuários** e preenche **Configurações**.

## Nota fiscal (Focus NFe)

1. Crie a conta na [Focus NFe](https://focusnfe.com.br) e cadastre a empresa com o **certificado digital A1**,
   o **CSC da NFC-e** (gerado no portal da SEFAZ-SE) e o regime tributário.
2. Copie o token da empresa para `FOCUS_NFE_TOKEN` e deixe `FOCUS_NFE_AMBIENTE="HOMOLOGACAO"`.
3. Em **Configurações**, preencha CNPJ, IE, endereço e confira com o contador o regime, CFOP, CSOSN/CST e CST de PIS/COFINS.
4. Cadastre o **NCM** de cada produto (obrigatório na nota).
5. Emita notas de teste; quando estiver tudo certo, troque para `PRODUCAO`.

Reforma tributária: em 2026 os campos de IBS/CBS são opcionais para o Simples Nacional. Para regime normal,
eles devem ser adicionados em `src/lib/fiscal/focus.ts` antes de ir para produção.

## Usar em outra loja

Cada loja roda sua própria cópia (banco e servidor separados). Para personalizar:
copie `prisma/lojas/raphone.ts`, troque nome, cor e logo (em `public/marcas/`), e rode o script uma vez.
O dono também pode trocar logo e cores pela tela **Configurações**.

## Servidor local na loja (Windows)

Para rodar num computador da própria loja, sem hospedagem na nuvem:

```bash
npm run empacotar:windows
```

Isso gera `dist/RAPHONE-Servidor-windows.zip` (cerca de 95 MB) com tudo dentro: Node.js portátil,
o sistema já compilado e os iniciadores. No computador da loja basta descompactar e dar dois cliques em
**Iniciar RAPHONE.bat**. Não precisa instalar nada.

- Banco de dados em `dados/loja.db` (SQLite), atualizado automaticamente quando sai versão nova.
- Backup automático ao ligar e a cada 4 horas em `backups/`, e **Fazer backup agora.bat** para backup manual.
- Celulares e outros PCs da loja acessam pelo endereço mostrado na janela (ex.: `http://192.168.0.10:3000`).
- Porta e token da Focus NFe ficam em `configuracao.txt`.
- Instruções para o lojista no `LEIA-ME.txt` do pacote.

O GitHub Actions gera e testa esse pacote num Windows de verdade a cada pull request
(aba **Actions** > *Pacote servidor local (Windows)* > artefato `RAPHONE-Servidor-windows`).

Para outra loja: `npm run empacotar:windows -- --loja=outraloja` (usa `prisma/lojas/outraloja.json`).

## Produção (nuvem)

1. Crie um banco PostgreSQL (ex.: Neon, Supabase, Railway).
2. Em `prisma/schema.prisma`, troque `provider = "sqlite"` por `provider = "postgresql"`.
   Apague a pasta `prisma/migrations` e gere uma nova migração com `npx prisma migrate dev --name inicial`
   apontando para o Postgres.
3. Configure `DATABASE_URL`, `COOKIE_SEGURO="true"` (servidor com HTTPS) e as variáveis da Focus NFe, e rode
   `npm run db:deploy && npm run loja:raphone && npm run build && npm start`
   (ou publique na Vercel / Railway).

## Estrutura

```
prisma/schema.prisma   modelos do banco (produtos, IMEI, estoque, vendas, clientes…)
src/lib/estoque.ts     regras de entrada, saída e ajuste de estoque
src/lib/vendas.ts      regras de venda e cancelamento
src/lib/relatorios.ts  cálculos de faturamento e estoque
src/lib/auth.ts        login, sessões e permissões
src/lib/fiscal/        montagem e envio de NFC-e / NF-e para a Focus NFe
prisma/lojas/          personalização de cada loja (nome, cor, logo)
servidor-local/        iniciador, backup e instruções do pacote de servidor local
scripts/empacotar.mjs  gera o pacote .zip do servidor local
src/app/…              telas do sistema
tests/                 testes automáticos
```
