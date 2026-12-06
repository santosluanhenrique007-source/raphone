import { prisma } from "@/lib/db";

export async function limparBanco() {
  await prisma.sessao.deleteMany();
  await prisma.itemSerial.deleteMany();
  await prisma.movimentacaoEstoque.deleteMany();
  await prisma.vendaItem.deleteMany();
  await prisma.venda.deleteMany();
  await prisma.produto.deleteMany();
  await prisma.categoria.deleteMany();
  await prisma.cliente.deleteMany();
  await prisma.fornecedor.deleteMany();
  await prisma.usuario.deleteMany();
  await prisma.configuracaoLoja.deleteMany();
}

let seq = 0;
export function criarProduto(dados: Partial<{ nome: string; precoCusto: number; precoVenda: number; controlaSerial: boolean; estoqueMinimo: number }> = {}) {
  seq++;
  return prisma.produto.create({
    data: {
      sku: `TESTE-${seq}-${Date.now()}`,
      nome: dados.nome ?? `Produto ${seq}`,
      precoCusto: dados.precoCusto ?? 1000,
      precoVenda: dados.precoVenda ?? 2000,
      controlaSerial: dados.controlaSerial ?? false,
      estoqueMinimo: dados.estoqueMinimo ?? 0,
    },
  });
}
