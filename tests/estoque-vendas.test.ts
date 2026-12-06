import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { registrarEntrada, registrarSaidaOuAjuste } from "@/lib/estoque";
import { cancelarVenda, registrarVenda } from "@/lib/vendas";
import { resumoFaturamento } from "@/lib/relatorios";
import { criarProduto, limparBanco } from "./helpers";

beforeEach(limparBanco);

describe("entrada de estoque", () => {
  it("soma estoque, registra movimentação e calcula custo médio", async () => {
    const p = await criarProduto({ precoCusto: 1000 });
    await registrarEntrada({ produtoId: p.id, quantidade: 10, custoUnitario: 1000 });
    await registrarEntrada({ produtoId: p.id, quantidade: 10, custoUnitario: 2000 });
    const atual = await prisma.produto.findUniqueOrThrow({ where: { id: p.id } });
    expect(atual.estoqueAtual).toBe(20);
    expect(atual.precoCusto).toBe(1500);
    expect(await prisma.movimentacaoEstoque.count({ where: { produtoId: p.id } })).toBe(2);
  });

  it("exige um IMEI por unidade em produto com serial", async () => {
    const cel = await criarProduto({ controlaSerial: true });
    await expect(
      registrarEntrada({ produtoId: cel.id, quantidade: 2, seriais: ["111"] }),
    ).rejects.toThrow(/IMEI/);
    await registrarEntrada({ produtoId: cel.id, quantidade: 2, seriais: ["111", "222"] });
    await expect(
      registrarEntrada({ produtoId: cel.id, quantidade: 1, seriais: ["111"] }),
    ).rejects.toThrow(/já cadastrado/);
    expect((await prisma.produto.findUniqueOrThrow({ where: { id: cel.id } })).estoqueAtual).toBe(2);
  });
});

describe("saída e ajuste", () => {
  it("não deixa estoque negativo e ajusta para o valor contado", async () => {
    const p = await criarProduto();
    await registrarEntrada({ produtoId: p.id, quantidade: 5 });
    await expect(
      registrarSaidaOuAjuste({ produtoId: p.id, tipo: "SAIDA", quantidade: 6 }),
    ).rejects.toThrow(/insuficiente/);
    await registrarSaidaOuAjuste({ produtoId: p.id, tipo: "AJUSTE", quantidade: 3 });
    const atual = await prisma.produto.findUniqueOrThrow({ where: { id: p.id } });
    expect(atual.estoqueAtual).toBe(3);
  });
});

describe("vendas", () => {
  it("baixa estoque, marca IMEI como vendido e calcula totais", async () => {
    const capa = await criarProduto({ precoCusto: 500, precoVenda: 2000 });
    const cel = await criarProduto({ controlaSerial: true, precoCusto: 100000, precoVenda: 150000 });
    await registrarEntrada({ produtoId: capa.id, quantidade: 10 });
    await registrarEntrada({ produtoId: cel.id, quantidade: 2, seriais: ["IMEI-A", "IMEI-B"] });

    const venda = await registrarVenda({
      itens: [
        { produtoId: capa.id, quantidade: 2 },
        { produtoId: cel.id, quantidade: 1, seriais: ["IMEI-A"] },
      ],
      desconto: 1000,
      formaPagamento: "PIX",
    });

    expect(venda.subtotal).toBe(2 * 2000 + 150000);
    expect(venda.total).toBe(venda.subtotal - 1000);
    expect(venda.custoTotal).toBe(2 * 500 + 100000);
    expect((await prisma.produto.findUniqueOrThrow({ where: { id: capa.id } })).estoqueAtual).toBe(8);
    expect((await prisma.itemSerial.findUniqueOrThrow({ where: { serial: "IMEI-A" } })).status).toBe("VENDIDO");

    const resumo = await resumoFaturamento(new Date(0), new Date(Date.now() + 60_000));
    expect(resumo.faturamento).toBe(venda.total);
    expect(resumo.quantidadeVendas).toBe(1);
  });

  it("não vende sem estoque e desfaz tudo em caso de erro", async () => {
    const p = await criarProduto();
    await registrarEntrada({ produtoId: p.id, quantidade: 1 });
    await expect(
      registrarVenda({ itens: [{ produtoId: p.id, quantidade: 2 }], formaPagamento: "DINHEIRO" }),
    ).rejects.toThrow(/insuficiente/);
    expect(await prisma.venda.count()).toBe(0);
    expect((await prisma.produto.findUniqueOrThrow({ where: { id: p.id } })).estoqueAtual).toBe(1);
  });

  it("não vende IMEI que já foi vendido", async () => {
    const cel = await criarProduto({ controlaSerial: true });
    await registrarEntrada({ produtoId: cel.id, quantidade: 2, seriais: ["X1", "X2"] });
    await registrarVenda({ itens: [{ produtoId: cel.id, quantidade: 1, seriais: ["X1"] }], formaPagamento: "PIX" });
    await expect(
      registrarVenda({ itens: [{ produtoId: cel.id, quantidade: 1, seriais: ["X1"] }], formaPagamento: "PIX" }),
    ).rejects.toThrow(/já vendido/);
  });

  it("cancelamento devolve estoque e IMEI, e sai do faturamento", async () => {
    const cel = await criarProduto({ controlaSerial: true });
    await registrarEntrada({ produtoId: cel.id, quantidade: 1, seriais: ["Z9"] });
    const venda = await registrarVenda({
      itens: [{ produtoId: cel.id, quantidade: 1, seriais: ["Z9"] }],
      formaPagamento: "CARTAO_CREDITO",
    });
    await cancelarVenda(venda.id, "cliente desistiu");
    expect((await prisma.produto.findUniqueOrThrow({ where: { id: cel.id } })).estoqueAtual).toBe(1);
    expect((await prisma.itemSerial.findUniqueOrThrow({ where: { serial: "Z9" } })).status).toBe("EM_ESTOQUE");
    await expect(cancelarVenda(venda.id)).rejects.toThrow(/já foi cancelada/);
    const resumo = await resumoFaturamento(new Date(0), new Date(Date.now() + 60_000));
    expect(resumo.faturamento).toBe(0);
  });
});
