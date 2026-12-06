import { prisma, type Tx } from "./db";
import { ErroNegocio } from "./erros";

/** Normaliza lista de seriais (IMEI) digitada um por linha / separada por vírgula. */
export function normalizarSeriais(texto: string | string[] | undefined | null): string[] {
  if (!texto) return [];
  const lista = Array.isArray(texto) ? texto : texto.split(/[\n,;]+/);
  return lista.map((s) => s.trim()).filter(Boolean);
}

/**
 * Altera o estoque de um produto e registra a movimentação.
 * `quantidade` positiva = entrada, negativa = saída. Não permite estoque negativo.
 */
export async function movimentar(
  tx: Tx,
  dados: {
    produtoId: number;
    tipo: string;
    quantidade: number;
    custoUnitario?: number | null;
    fornecedorId?: number | null;
    vendaId?: number | null;
    documento?: string | null;
    observacao?: string | null;
    usuarioId?: number | null;
  },
) {
  if (!Number.isInteger(dados.quantidade) || dados.quantidade === 0) {
    throw new ErroNegocio("Quantidade deve ser um número inteiro diferente de zero.");
  }
  const produto = await tx.produto.findUnique({ where: { id: dados.produtoId } });
  if (!produto) throw new ErroNegocio("Produto não encontrado.");

  // Atualização condicional evita estoque negativo mesmo com vendas simultâneas.
  const res = await tx.produto.updateMany({
    where: {
      id: produto.id,
      ...(dados.quantidade < 0 ? { estoqueAtual: { gte: -dados.quantidade } } : {}),
    },
    data: { estoqueAtual: { increment: dados.quantidade } },
  });
  if (res.count === 0) {
    throw new ErroNegocio(
      `Estoque insuficiente de "${produto.nome}" (disponível: ${produto.estoqueAtual}).`,
    );
  }
  const atualizado = await tx.produto.findUniqueOrThrow({ where: { id: produto.id } });

  return tx.movimentacaoEstoque.create({
    data: {
      produtoId: produto.id,
      tipo: dados.tipo,
      quantidade: dados.quantidade,
      estoqueApos: atualizado.estoqueAtual,
      custoUnitario: dados.custoUnitario ?? null,
      fornecedorId: dados.fornecedorId ?? null,
      vendaId: dados.vendaId ?? null,
      documento: dados.documento ?? null,
      observacao: dados.observacao ?? null,
      usuarioId: dados.usuarioId ?? null,
    },
  });
}

/**
 * Entrada de mercadoria (compra de fornecedor).
 * Para produtos com IMEI/serial, informe um serial por unidade.
 * Atualiza o custo do produto pelo custo médio ponderado.
 */
export async function registrarEntrada(dados: {
  produtoId: number;
  quantidade: number;
  custoUnitario?: number | null;
  fornecedorId?: number | null;
  documento?: string | null;
  observacao?: string | null;
  seriais?: string[];
  usuarioId?: number | null;
}) {
  if (!Number.isInteger(dados.quantidade) || dados.quantidade <= 0) {
    throw new ErroNegocio("A quantidade de entrada deve ser maior que zero.");
  }
  return prisma.$transaction(async (tx) => {
    const produto = await tx.produto.findUnique({ where: { id: dados.produtoId } });
    if (!produto) throw new ErroNegocio("Produto não encontrado.");

    const seriais = dados.seriais ?? [];
    if (produto.controlaSerial) {
      if (seriais.length !== dados.quantidade) {
        throw new ErroNegocio(
          `Informe ${dados.quantidade} IMEI/número(s) de série (um por unidade). Recebidos: ${seriais.length}.`,
        );
      }
      if (new Set(seriais).size !== seriais.length) {
        throw new ErroNegocio("Há IMEI/número de série repetido na lista.");
      }
      const existentes = await tx.itemSerial.findMany({ where: { serial: { in: seriais } } });
      if (existentes.length) {
        throw new ErroNegocio(
          `IMEI/série já cadastrado: ${existentes.map((e) => e.serial).join(", ")}.`,
        );
      }
      await tx.itemSerial.createMany({
        data: seriais.map((serial) => ({ produtoId: produto.id, serial })),
      });
    } else if (seriais.length) {
      throw new ErroNegocio("Este produto não controla IMEI/número de série.");
    }

    if (dados.custoUnitario != null && dados.custoUnitario >= 0) {
      const estoqueAnterior = Math.max(produto.estoqueAtual, 0);
      const novoCusto = Math.round(
        (produto.precoCusto * estoqueAnterior + dados.custoUnitario * dados.quantidade) /
          (estoqueAnterior + dados.quantidade),
      );
      await tx.produto.update({ where: { id: produto.id }, data: { precoCusto: novoCusto } });
    }

    return movimentar(tx, {
      produtoId: produto.id,
      tipo: "ENTRADA",
      quantidade: dados.quantidade,
      custoUnitario: dados.custoUnitario ?? produto.precoCusto,
      fornecedorId: dados.fornecedorId,
      documento: dados.documento,
      observacao: dados.observacao,
      usuarioId: dados.usuarioId,
    });
  });
}

/**
 * Saída manual (perda, defeito, uso interno) ou ajuste de inventário.
 * Ajuste: informe o estoque contado; a diferença é lançada.
 */
export async function registrarSaidaOuAjuste(dados: {
  produtoId: number;
  tipo: "SAIDA" | "AJUSTE";
  quantidade: number; // SAIDA: quantidade que saiu. AJUSTE: estoque contado.
  observacao?: string | null;
  seriais?: string[];
  usuarioId?: number | null;
}) {
  return prisma.$transaction(async (tx) => {
    const produto = await tx.produto.findUnique({ where: { id: dados.produtoId } });
    if (!produto) throw new ErroNegocio("Produto não encontrado.");
    if (!Number.isInteger(dados.quantidade) || dados.quantidade < 0) {
      throw new ErroNegocio("Quantidade inválida.");
    }

    const delta =
      dados.tipo === "SAIDA" ? -dados.quantidade : dados.quantidade - produto.estoqueAtual;
    if (delta === 0) throw new ErroNegocio("Nada a alterar: o estoque já está nesse valor.");

    if (produto.controlaSerial) {
      if (delta > 0) {
        throw new ErroNegocio("Para aumentar estoque de produto com IMEI, use a tela de entrada.");
      }
      const seriais = dados.seriais ?? [];
      if (seriais.length !== -delta) {
        throw new ErroNegocio(`Informe os ${-delta} IMEI/número(s) de série que saíram.`);
      }
      const r = await tx.itemSerial.updateMany({
        where: { produtoId: produto.id, serial: { in: seriais }, status: "EM_ESTOQUE" },
        data: { status: "BAIXADO" },
      });
      if (r.count !== seriais.length) {
        throw new ErroNegocio("Algum IMEI/série informado não está em estoque para este produto.");
      }
    }

    return movimentar(tx, {
      produtoId: produto.id,
      tipo: dados.tipo,
      quantidade: delta,
      observacao: dados.observacao,
      usuarioId: dados.usuarioId,
    });
  });
}
