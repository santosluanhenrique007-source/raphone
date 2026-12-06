import { prisma } from "./db";

export function inicioDoDia(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
export function inicioDoMes(d = new Date()) {
  return new Date(d.getFullYear(), d.getMonth(), 1);
}

export async function resumoFaturamento(de: Date, ate: Date) {
  const where = { status: "CONCLUIDA", createdAt: { gte: de, lt: ate } };
  const agg = await prisma.venda.aggregate({
    where,
    _sum: { total: true, custoTotal: true, desconto: true },
    _count: true,
  });
  const faturamento = agg._sum.total ?? 0;
  const custo = agg._sum.custoTotal ?? 0;
  const qtd = agg._count;
  return {
    faturamento,
    custo,
    lucroBruto: faturamento - custo,
    descontos: agg._sum.desconto ?? 0,
    quantidadeVendas: qtd,
    ticketMedio: qtd ? Math.round(faturamento / qtd) : 0,
  };
}

export async function faturamentoPorFormaPagamento(de: Date, ate: Date) {
  const grupos = await prisma.venda.groupBy({
    by: ["formaPagamento"],
    where: { status: "CONCLUIDA", createdAt: { gte: de, lt: ate } },
    _sum: { total: true },
    _count: true,
  });
  return grupos
    .map((g) => ({ formaPagamento: g.formaPagamento, total: g._sum.total ?? 0, vendas: g._count }))
    .sort((a, b) => b.total - a.total);
}

export async function maisVendidos(de: Date, ate: Date, limite = 10) {
  const grupos = await prisma.vendaItem.groupBy({
    by: ["produtoId"],
    where: { venda: { status: "CONCLUIDA", createdAt: { gte: de, lt: ate } } },
    _sum: { quantidade: true, total: true },
    orderBy: { _sum: { total: "desc" } },
    take: limite,
  });
  const produtos = await prisma.produto.findMany({
    where: { id: { in: grupos.map((g) => g.produtoId) } },
    select: { id: true, nome: true, sku: true },
  });
  const porId = new Map(produtos.map((p) => [p.id, p]));
  return grupos.map((g) => ({
    produto: porId.get(g.produtoId)!,
    quantidade: g._sum.quantidade ?? 0,
    total: g._sum.total ?? 0,
  }));
}

export async function faturamentoPorCategoria(de: Date, ate: Date) {
  const itens = await prisma.vendaItem.findMany({
    where: { venda: { status: "CONCLUIDA", createdAt: { gte: de, lt: ate } } },
    select: { total: true, produto: { select: { categoria: { select: { nome: true } } } } },
  });
  const mapa = new Map<string, number>();
  for (const i of itens) {
    const nome = i.produto.categoria?.nome ?? "Sem categoria";
    mapa.set(nome, (mapa.get(nome) ?? 0) + i.total);
  }
  return [...mapa.entries()].map(([categoria, total]) => ({ categoria, total })).sort((a, b) => b.total - a.total);
}

export async function resumoEstoque() {
  const produtos = await prisma.produto.findMany({
    where: { ativo: true },
    select: { estoqueAtual: true, precoCusto: true, precoVenda: true, estoqueMinimo: true },
  });
  let valorCusto = 0;
  let valorVenda = 0;
  let unidades = 0;
  let abaixoDoMinimo = 0;
  for (const p of produtos) {
    valorCusto += p.estoqueAtual * p.precoCusto;
    valorVenda += p.estoqueAtual * p.precoVenda;
    unidades += p.estoqueAtual;
    if (p.estoqueAtual <= p.estoqueMinimo) abaixoDoMinimo++;
  }
  return { produtos: produtos.length, unidades, valorCusto, valorVenda, abaixoDoMinimo };
}

export async function produtosEstoqueBaixo(limite = 20) {
  // SQLite/Prisma não compara duas colunas no where; filtramos em memória.
  const produtos = await prisma.produto.findMany({
    where: { ativo: true },
    orderBy: { estoqueAtual: "asc" },
    select: { id: true, nome: true, sku: true, estoqueAtual: true, estoqueMinimo: true },
  });
  return produtos.filter((p) => p.estoqueAtual <= p.estoqueMinimo).slice(0, limite);
}
