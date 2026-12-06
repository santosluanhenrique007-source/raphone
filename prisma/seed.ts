// Dados de exemplo para testar o sistema. Rode: npm run db:seed
import { PrismaClient } from "@prisma/client";
import { aplicarLoja } from "./lojas/raphone";

const prisma = new PrismaClient();

async function main() {
  await aplicarLoja(prisma);
  if (await prisma.produto.count()) {
    console.log("Banco já tem produtos; seed ignorado.");
    return;
  }
  const cat = async (nome: string, tipo: string) => prisma.categoria.create({ data: { nome, tipo } });
  const celulares = await cat("Celulares", "CELULAR");
  const acessorios = await cat("Acessórios", "ACESSORIO");
  const roupas = await cat("Roupas", "ROUPA");
  const perfumes = await cat("Perfumes", "PERFUME");
  await cat("Eletrônicos", "ELETRONICO");

  const fornecedor = await prisma.fornecedor.create({
    data: { nome: "Distribuidora Exemplo", telefone: "(11) 99999-0000" },
  });
  await prisma.cliente.create({ data: { nome: "Cliente Exemplo", telefone: "(11) 98888-0000" } });

  const iphone = await prisma.produto.create({
    data: {
      sku: "CEL-IP15-128-PT", nome: "iPhone 15 128GB Preto", marca: "Apple", categoriaId: celulares.id, codigoBarras: "7890000000004",
      precoCusto: 450000, precoVenda: 549900, estoqueMinimo: 2, controlaSerial: true, ncm: "85171300", cfop: "5102",
    },
  });
  const imeis = ["350000000000001", "350000000000002", "350000000000003"];
  await prisma.itemSerial.createMany({ data: imeis.map((serial) => ({ produtoId: iphone.id, serial })) });

  const outros = [
    { sku: "ACE-CAPA-IP15", nome: "Capa silicone iPhone 15", categoriaId: acessorios.id, precoCusto: 1500, precoVenda: 4990, estoqueMinimo: 5, qtd: 20, codigoBarras: "7890000000011" },
    { sku: "ACE-CARREG-20W", nome: "Carregador USB-C 20W", categoriaId: acessorios.id, precoCusto: 3500, precoVenda: 8990, estoqueMinimo: 5, qtd: 3, codigoBarras: "7890000000028" },
    { sku: "ROU-CAM-BAS-M-PT", nome: "Camiseta básica", tamanho: "M", cor: "Preta", categoriaId: roupas.id, precoCusto: 2000, precoVenda: 5990, estoqueMinimo: 3, qtd: 10 },
    { sku: "ROU-CAM-BAS-G-PT", nome: "Camiseta básica", tamanho: "G", cor: "Preta", categoriaId: roupas.id, precoCusto: 2000, precoVenda: 5990, estoqueMinimo: 3, qtd: 8 },
    { sku: "PER-EXEMPLO-100", nome: "Perfume Exemplo EDP", tamanho: "100ml", categoriaId: perfumes.id, precoCusto: 12000, precoVenda: 24990, estoqueMinimo: 2, qtd: 6 },
  ];
  const lista = [{ id: iphone.id, qtd: imeis.length, custo: iphone.precoCusto }];
  for (const { qtd, ...dados } of outros) {
    const p = await prisma.produto.create({ data: dados });
    lista.push({ id: p.id, qtd, custo: p.precoCusto });
  }
  for (const item of lista) {
    await prisma.produto.update({ where: { id: item.id }, data: { estoqueAtual: item.qtd } });
    await prisma.movimentacaoEstoque.create({
      data: {
        produtoId: item.id, tipo: "ENTRADA", quantidade: item.qtd, estoqueApos: item.qtd,
        custoUnitario: item.custo, fornecedorId: fornecedor.id, observacao: "Estoque inicial (seed)",
      },
    });
  }
  console.log("Dados de exemplo criados.");
}

main().finally(() => prisma.$disconnect());
