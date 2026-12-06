/*
  Warnings:

  - You are about to drop the column `endereco` on the `Cliente` table. All the data in the column will be lost.
  - You are about to drop the column `endereco` on the `Fornecedor` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Produto" ADD COLUMN "icmsSituacao" TEXT;

-- CreateTable
CREATE TABLE "ConfiguracaoLoja" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT DEFAULT 1,
    "nomeFantasia" TEXT NOT NULL DEFAULT 'Minha Loja',
    "razaoSocial" TEXT,
    "cnpj" TEXT,
    "inscricaoEstadual" TEXT,
    "inscricaoMunicipal" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "municipio" TEXT,
    "uf" TEXT,
    "corPrimaria" TEXT NOT NULL DEFAULT '#2563eb',
    "mensagemComprovante" TEXT,
    "regimeTributario" TEXT NOT NULL DEFAULT 'SIMPLES_NACIONAL',
    "cfopPadrao" TEXT NOT NULL DEFAULT '5102',
    "icmsSituacaoPadrao" TEXT NOT NULL DEFAULT '102',
    "pisSituacaoPadrao" TEXT NOT NULL DEFAULT '49',
    "cofinsSituacaoPadrao" TEXT NOT NULL DEFAULT '49',
    "modeloFiscalPadrao" TEXT NOT NULL DEFAULT 'NFCE',
    "updatedAt" DATETIME NOT NULL
);

-- CreateTable
CREATE TABLE "Usuario" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "login" TEXT NOT NULL,
    "senhaHash" TEXT NOT NULL,
    "papel" TEXT NOT NULL DEFAULT 'VENDEDOR',
    "ativo" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- CreateTable
CREATE TABLE "Sessao" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "usuarioId" INTEGER NOT NULL,
    "expiraEm" DATETIME NOT NULL,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Sessao_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- RedefineTables
PRAGMA defer_foreign_keys=ON;
PRAGMA foreign_keys=OFF;
CREATE TABLE "new_Cliente" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "cpfCnpj" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "inscricaoEstadual" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "municipio" TEXT,
    "uf" TEXT,
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Cliente" ("cpfCnpj", "createdAt", "email", "id", "nome", "observacao", "telefone") SELECT "cpfCnpj", "createdAt", "email", "id", "nome", "observacao", "telefone" FROM "Cliente";
DROP TABLE "Cliente";
ALTER TABLE "new_Cliente" RENAME TO "Cliente";
CREATE UNIQUE INDEX "Cliente_cpfCnpj_key" ON "Cliente"("cpfCnpj");
CREATE TABLE "new_Fornecedor" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "nome" TEXT NOT NULL,
    "cpfCnpj" TEXT,
    "telefone" TEXT,
    "email" TEXT,
    "inscricaoEstadual" TEXT,
    "cep" TEXT,
    "logradouro" TEXT,
    "numero" TEXT,
    "complemento" TEXT,
    "bairro" TEXT,
    "municipio" TEXT,
    "uf" TEXT,
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
);
INSERT INTO "new_Fornecedor" ("cpfCnpj", "createdAt", "email", "id", "nome", "observacao", "telefone") SELECT "cpfCnpj", "createdAt", "email", "id", "nome", "observacao", "telefone" FROM "Fornecedor";
DROP TABLE "Fornecedor";
ALTER TABLE "new_Fornecedor" RENAME TO "Fornecedor";
CREATE UNIQUE INDEX "Fornecedor_cpfCnpj_key" ON "Fornecedor"("cpfCnpj");
CREATE TABLE "new_MovimentacaoEstoque" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "produtoId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "quantidade" INTEGER NOT NULL,
    "estoqueApos" INTEGER NOT NULL,
    "custoUnitario" INTEGER,
    "fornecedorId" INTEGER,
    "vendaId" INTEGER,
    "documento" TEXT,
    "usuarioId" INTEGER,
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "MovimentacaoEstoque_produtoId_fkey" FOREIGN KEY ("produtoId") REFERENCES "Produto" ("id") ON DELETE RESTRICT ON UPDATE CASCADE,
    CONSTRAINT "MovimentacaoEstoque_fornecedorId_fkey" FOREIGN KEY ("fornecedorId") REFERENCES "Fornecedor" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MovimentacaoEstoque_vendaId_fkey" FOREIGN KEY ("vendaId") REFERENCES "Venda" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "MovimentacaoEstoque_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_MovimentacaoEstoque" ("createdAt", "custoUnitario", "documento", "estoqueApos", "fornecedorId", "id", "observacao", "produtoId", "quantidade", "tipo", "vendaId") SELECT "createdAt", "custoUnitario", "documento", "estoqueApos", "fornecedorId", "id", "observacao", "produtoId", "quantidade", "tipo", "vendaId" FROM "MovimentacaoEstoque";
DROP TABLE "MovimentacaoEstoque";
ALTER TABLE "new_MovimentacaoEstoque" RENAME TO "MovimentacaoEstoque";
CREATE INDEX "MovimentacaoEstoque_produtoId_createdAt_idx" ON "MovimentacaoEstoque"("produtoId", "createdAt");
CREATE INDEX "MovimentacaoEstoque_createdAt_idx" ON "MovimentacaoEstoque"("createdAt");
CREATE TABLE "new_Venda" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "clienteId" INTEGER,
    "usuarioId" INTEGER,
    "subtotal" INTEGER NOT NULL,
    "desconto" INTEGER NOT NULL DEFAULT 0,
    "total" INTEGER NOT NULL,
    "custoTotal" INTEGER NOT NULL DEFAULT 0,
    "formaPagamento" TEXT NOT NULL,
    "parcelas" INTEGER NOT NULL DEFAULT 1,
    "status" TEXT NOT NULL DEFAULT 'CONCLUIDA',
    "statusFiscal" TEXT NOT NULL DEFAULT 'NAO_EMITIDA',
    "modeloFiscal" TEXT,
    "refFiscal" TEXT,
    "chaveNfe" TEXT,
    "numeroNota" TEXT,
    "serieNota" TEXT,
    "urlDanfe" TEXT,
    "urlXml" TEXT,
    "mensagemFiscal" TEXT,
    "ambienteFiscal" TEXT,
    "observacao" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "canceladaEm" DATETIME,
    CONSTRAINT "Venda_clienteId_fkey" FOREIGN KEY ("clienteId") REFERENCES "Cliente" ("id") ON DELETE SET NULL ON UPDATE CASCADE,
    CONSTRAINT "Venda_usuarioId_fkey" FOREIGN KEY ("usuarioId") REFERENCES "Usuario" ("id") ON DELETE SET NULL ON UPDATE CASCADE
);
INSERT INTO "new_Venda" ("canceladaEm", "chaveNfe", "clienteId", "createdAt", "custoTotal", "desconto", "formaPagamento", "id", "observacao", "parcelas", "status", "statusFiscal", "subtotal", "total") SELECT "canceladaEm", "chaveNfe", "clienteId", "createdAt", "custoTotal", "desconto", "formaPagamento", "id", "observacao", "parcelas", "status", "statusFiscal", "subtotal", "total" FROM "Venda";
DROP TABLE "Venda";
ALTER TABLE "new_Venda" RENAME TO "Venda";
CREATE UNIQUE INDEX "Venda_refFiscal_key" ON "Venda"("refFiscal");
CREATE INDEX "Venda_createdAt_idx" ON "Venda"("createdAt");
PRAGMA foreign_keys=ON;
PRAGMA defer_foreign_keys=OFF;

-- CreateIndex
CREATE UNIQUE INDEX "Usuario_login_key" ON "Usuario"("login");
