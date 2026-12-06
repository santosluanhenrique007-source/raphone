import { prisma } from "./db";
import { ErroNegocio } from "./erros";
import { movimentar } from "./estoque";
import { FORMAS_PAGAMENTO } from "./constantes";

export type ItemCarrinho = {
  produtoId: number;
  quantidade: number;
  /** Preço unitário em centavos. Se omitido, usa o preço de venda do cadastro. */
  precoUnitario?: number;
  seriais?: string[];
};

export async function registrarVenda(dados: {
  itens: ItemCarrinho[];
  clienteId?: number | null;
  desconto?: number;
  formaPagamento: string;
  parcelas?: number;
  observacao?: string | null;
  usuarioId?: number | null;
}) {
  if (!dados.itens.length) throw new ErroNegocio("Adicione ao menos um produto.");
  if (!(dados.formaPagamento in FORMAS_PAGAMENTO)) {
    throw new ErroNegocio("Forma de pagamento inválida.");
  }
  const desconto = dados.desconto ?? 0;
  if (!Number.isInteger(desconto) || desconto < 0) throw new ErroNegocio("Desconto inválido.");

  return prisma.$transaction(async (tx) => {
    const ids = [...new Set(dados.itens.map((i) => i.produtoId))];
    const produtos = await tx.produto.findMany({ where: { id: { in: ids }, ativo: true } });
    const porId = new Map(produtos.map((p) => [p.id, p]));

    const linhas = dados.itens.map((item) => {
      const produto = porId.get(item.produtoId);
      if (!produto) throw new ErroNegocio("Produto não encontrado ou inativo.");
      if (!Number.isInteger(item.quantidade) || item.quantidade <= 0) {
        throw new ErroNegocio(`Quantidade inválida para "${produto.nome}".`);
      }
      const preco = item.precoUnitario ?? produto.precoVenda;
      if (!Number.isInteger(preco) || preco < 0) {
        throw new ErroNegocio(`Preço inválido para "${produto.nome}".`);
      }
      const seriais = item.seriais ?? [];
      if (produto.controlaSerial && seriais.length !== item.quantidade) {
        throw new ErroNegocio(
          `Informe o IMEI/série de cada unidade de "${produto.nome}" (${item.quantidade}).`,
        );
      }
      return { item, produto, preco, seriais, total: preco * item.quantidade };
    });

    const subtotal = linhas.reduce((s, l) => s + l.total, 0);
    if (desconto > subtotal) throw new ErroNegocio("Desconto maior que o valor da venda.");
    const custoTotal = linhas.reduce((s, l) => s + l.produto.precoCusto * l.item.quantidade, 0);

    const venda = await tx.venda.create({
      data: {
        clienteId: dados.clienteId ?? null,
        usuarioId: dados.usuarioId ?? null,
        subtotal,
        desconto,
        total: subtotal - desconto,
        custoTotal,
        formaPagamento: dados.formaPagamento,
        parcelas: Math.max(1, dados.parcelas ?? 1),
        observacao: dados.observacao ?? null,
      },
    });

    for (const l of linhas) {
      const vendaItem = await tx.vendaItem.create({
        data: {
          vendaId: venda.id,
          produtoId: l.produto.id,
          quantidade: l.item.quantidade,
          precoUnitario: l.preco,
          custoUnitario: l.produto.precoCusto,
          total: l.total,
        },
      });
      if (l.seriais.length) {
        const r = await tx.itemSerial.updateMany({
          where: { produtoId: l.produto.id, serial: { in: l.seriais }, status: "EM_ESTOQUE" },
          data: { status: "VENDIDO", vendaItemId: vendaItem.id },
        });
        if (r.count !== new Set(l.seriais).size || r.count !== l.seriais.length) {
          throw new ErroNegocio(
            `IMEI/série inválido ou já vendido para "${l.produto.nome}".`,
          );
        }
      }
      await movimentar(tx, {
        produtoId: l.produto.id,
        tipo: "VENDA",
        quantidade: -l.item.quantidade,
        vendaId: venda.id,
        usuarioId: dados.usuarioId,
      });
    }

    return venda;
  });
}

/** Cancela a venda e devolve os itens ao estoque. */
export async function cancelarVenda(vendaId: number, motivo?: string, usuarioId?: number | null) {
  return prisma.$transaction(async (tx) => {
    const venda = await tx.venda.findUnique({
      where: { id: vendaId },
      include: { itens: { include: { seriais: true } } },
    });
    if (!venda) throw new ErroNegocio("Venda não encontrada.");
    if (venda.status === "CANCELADA") throw new ErroNegocio("Esta venda já foi cancelada.");
    if (venda.statusFiscal === "EMITIDA" || venda.statusFiscal === "PROCESSANDO") {
      throw new ErroNegocio("Esta venda tem nota fiscal. Cancele a nota primeiro e depois a venda.");
    }

    for (const item of venda.itens) {
      if (item.seriais.length) {
        await tx.itemSerial.updateMany({
          where: { vendaItemId: item.id },
          data: { status: "EM_ESTOQUE", vendaItemId: null },
        });
      }
      await movimentar(tx, {
        produtoId: item.produtoId,
        tipo: "CANCELAMENTO_VENDA",
        quantidade: item.quantidade,
        vendaId: venda.id,
        observacao: motivo ?? null,
        usuarioId,
      });
    }

    return tx.venda.update({
      where: { id: venda.id },
      data: {
        status: "CANCELADA",
        canceladaEm: new Date(),
        observacao: motivo ? `${venda.observacao ?? ""}\nCancelada: ${motivo}`.trim() : venda.observacao,
      },
    });
  });
}
