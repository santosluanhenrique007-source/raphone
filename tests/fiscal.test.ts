import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { prisma } from "@/lib/db";
import { dataEmissao, interpretarResposta, montarNota, ratearDesconto } from "@/lib/fiscal/focus";
import { emitirNota, cancelarNota } from "@/lib/fiscal/notas";
import { registrarEntrada } from "@/lib/estoque";
import { cancelarVenda, registrarVenda } from "@/lib/vendas";
import { limparBanco } from "./helpers";

async function cenario() {
  await prisma.configuracaoLoja.create({
    data: { id: 1, nomeFantasia: "Loja Teste", cnpj: "12.345.678/0001-90", uf: "SE", regimeTributario: "SIMPLES_NACIONAL" },
  });
  const cel = await prisma.produto.create({
    data: { sku: "CEL1", nome: "Celular X", precoVenda: 100000, precoCusto: 70000, controlaSerial: true, ncm: "8517.13.00", codigoBarras: "7890000000004" },
  });
  const capa = await prisma.produto.create({ data: { sku: "CAPA1", nome: "Capa", precoVenda: 3000, ncm: "39269090" } });
  await registrarEntrada({ produtoId: cel.id, quantidade: 1, seriais: ["IMEI123"] });
  await registrarEntrada({ produtoId: capa.id, quantidade: 5 });
  const venda = await registrarVenda({
    itens: [
      { produtoId: cel.id, quantidade: 1, seriais: ["IMEI123"] },
      { produtoId: capa.id, quantidade: 2 },
    ],
    desconto: 1001,
    formaPagamento: "PIX",
  });
  return { venda, cel, capa };
}

async function vendaCompleta(id: number) {
  return prisma.venda.findUniqueOrThrow({
    where: { id },
    include: { cliente: true, itens: { include: { produto: true, seriais: { select: { serial: true } } } } },
  });
}

beforeEach(limparBanco);
afterEach(() => {
  vi.unstubAllGlobals();
  delete process.env.FOCUS_NFE_TOKEN;
});

describe("cálculos fiscais", () => {
  it("rateia o desconto sem perder centavos", () => {
    const partes = ratearDesconto([100000, 6000], 1001);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(1001);
    expect(partes[0]).toBeGreaterThan(partes[1]);
    expect(ratearDesconto([500, 500], 0)).toEqual([0, 0]);
  });

  it("usa o fuso de Sergipe (-03:00)", () => {
    expect(dataEmissao(new Date("2026-12-06T15:00:00Z"))).toBe("2026-12-06T12:00:00-03:00");
  });

  it("monta NFC-e com NCM, IMEI, desconto rateado e pagamento Pix", async () => {
    const { venda } = await cenario();
    const loja = await prisma.configuracaoLoja.findUniqueOrThrow({ where: { id: 1 } });
    const nota = montarNota(await vendaCompleta(venda.id), loja, "NFCE", "PRODUCAO");
    const itens = nota.items as Record<string, unknown>[];
    expect(nota.cnpj_emitente).toBe("12345678000190");
    expect(itens[0].codigo_ncm).toBe("85171300");
    expect(itens[0].descricao).toContain("IMEI123");
    expect(itens[0].icms_situacao_tributaria).toBe("102");
    expect(itens[0].cfop).toBe("5102");
    const somaDesc = itens.reduce((s, i) => s + Number(i.valor_desconto ?? 0), 0);
    expect(somaDesc.toFixed(2)).toBe("10.01");
    expect(nota.valor_total).toBe(((106000 - 1001) / 100).toFixed(2));
    expect(nota.formas_pagamento).toEqual([{ forma_pagamento: "17", valor_pagamento: "1049.99" }]);
  });

  it("em homologação troca a descrição do primeiro item, como a SEFAZ exige", async () => {
    const { venda } = await cenario();
    const loja = await prisma.configuracaoLoja.findUniqueOrThrow({ where: { id: 1 } });
    const nota = montarNota(await vendaCompleta(venda.id), loja, "NFCE", "HOMOLOGACAO");
    expect((nota.items as { descricao: string }[])[0].descricao).toMatch(/HOMOLOGACAO/);
  });

  it("recusa NF-e sem cliente com endereço e produto sem NCM", async () => {
    const { venda, capa } = await cenario();
    const loja = await prisma.configuracaoLoja.findUniqueOrThrow({ where: { id: 1 } });
    expect(() => montarNota({ ...venda, cliente: null, itens: [] } as never, loja, "NFE", "PRODUCAO")).toThrow();
    await prisma.produto.update({ where: { id: capa.id }, data: { ncm: null } });
    await expect(async () => montarNota(await vendaCompleta(venda.id), loja, "NFCE", "PRODUCAO")).rejects.toThrow(/NCM/);
  });

  it("interpreta as respostas da Focus", () => {
    const ok = interpretarResposta("https://x", { status: "autorizado", chave_nfe: "NFe123", numero: 7, caminho_danfe: "/arquivos/d.pdf" });
    expect(ok).toMatchObject({ statusFiscal: "EMITIDA", chave: "NFe123", numero: "7", urlDanfe: "https://x/arquivos/d.pdf" });
    expect(interpretarResposta("https://x", { status: "erro_autorizacao", mensagem_sefaz: "Rejeicao: NCM inexistente" })).toMatchObject({
      statusFiscal: "ERRO",
      mensagem: "Rejeicao: NCM inexistente",
    });
  });
});

describe("emissão (com a Focus simulada)", () => {
  it("emite, bloqueia cancelar a venda com nota ativa, cancela a nota e depois a venda", async () => {
    process.env.FOCUS_NFE_TOKEN = "token-teste";
    const { venda } = await cenario();
    const chamadas: { url: string; metodo: string; corpo: unknown }[] = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      chamadas.push({ url, metodo: init.method!, corpo: init.body ? JSON.parse(String(init.body)) : null });
      const corpo = init.method === "DELETE" ? { status: "cancelado" } : { status: "autorizado", chave_nfe: "NFe999", numero: "1", serie: "1" };
      return new Response(JSON.stringify(corpo), { status: 200 });
    });

    const emitida = await emitirNota(venda.id, "NFCE");
    expect(emitida.statusFiscal).toBe("EMITIDA");
    expect(emitida.chaveNfe).toBe("NFe999");
    expect(emitida.ambienteFiscal).toBe("HOMOLOGACAO");
    expect(chamadas[0].url).toMatch(/^https:\/\/homologacao\.focusnfe\.com\.br\/v2\/nfce\?ref=venda-/);

    await expect(emitirNota(venda.id, "NFCE")).rejects.toThrow(/já tem nota/);
    await expect(cancelarVenda(venda.id)).rejects.toThrow(/Cancele a nota primeiro/);
    await expect(cancelarNota(venda.id, "curta")).rejects.toThrow(/15 e 255/);

    await cancelarNota(venda.id, "Cliente desistiu da compra");
    expect(chamadas.at(-1)).toMatchObject({ metodo: "DELETE", corpo: { justificativa: "Cliente desistiu da compra" } });
    const v = await cancelarVenda(venda.id, "desistência");
    expect(v.status).toBe("CANCELADA");
  });

  it("guarda a rejeição para corrigir e reemitir", async () => {
    process.env.FOCUS_NFE_TOKEN = "token-teste";
    const { venda } = await cenario();
    vi.stubGlobal("fetch", async () =>
      new Response(JSON.stringify({ status: "erro_autorizacao", mensagem_sefaz: "Rejeicao: CSC invalido" }), { status: 422 }),
    );
    const v = await emitirNota(venda.id, "NFCE");
    expect(v.statusFiscal).toBe("ERRO");
    expect(v.mensagemFiscal).toContain("CSC");
  });

  it("sem token, avisa que o emissor não está configurado", async () => {
    const { venda } = await cenario();
    await expect(emitirNota(venda.id, "NFCE")).rejects.toThrow(/não configurado/);
  });
});
