import { prisma } from "../db";
import { ErroNegocio } from "../erros";
import { configuracaoLoja } from "../loja";
import {
  cancelarNotaNoEmissor,
  configuracaoFocus,
  consultarNota,
  enviarNota,
  montarNota,
  type ModeloFiscal,
  type RespostaFocus,
} from "./focus";

async function carregarVenda(vendaId: number) {
  const venda = await prisma.venda.findUnique({
    where: { id: vendaId },
    include: { cliente: true, itens: { include: { produto: true, seriais: { select: { serial: true } } } } },
  });
  if (!venda) throw new ErroNegocio("Venda não encontrada.");
  return venda;
}

async function gravar(vendaId: number, r: RespostaFocus) {
  return prisma.venda.update({
    where: { id: vendaId },
    data: {
      statusFiscal: r.statusFiscal,
      mensagemFiscal: r.mensagem,
      ...(r.chave ? { chaveNfe: r.chave } : {}),
      ...(r.numero ? { numeroNota: r.numero } : {}),
      ...(r.serie ? { serieNota: r.serie } : {}),
      ...(r.urlDanfe ? { urlDanfe: r.urlDanfe } : {}),
      ...(r.urlXml ? { urlXml: r.urlXml } : {}),
    },
  });
}

/** Emite NFC-e ou NF-e para a venda. Pode ser chamada de novo se a anterior deu erro. */
export async function emitirNota(vendaId: number, modelo: ModeloFiscal) {
  const cfg = configuracaoFocus();
  if (!cfg) throw new ErroNegocio("Emissor de nota não configurado. Peça ao dono para configurar a Focus NFe.");
  const venda = await carregarVenda(vendaId);
  if (venda.status === "CANCELADA") throw new ErroNegocio("Venda cancelada não pode ter nota emitida.");
  if (venda.statusFiscal === "EMITIDA") throw new ErroNegocio("Esta venda já tem nota emitida.");
  if (venda.statusFiscal === "PROCESSANDO") throw new ErroNegocio("A nota está sendo processada. Clique em Atualizar status.");

  const loja = await configuracaoLoja();
  const nota = montarNota(venda, loja, modelo, cfg.ambiente);
  // Referência nova a cada tentativa: a Focus não aceita reenviar a mesma ref após rejeição.
  const ref = `venda-${venda.id}-${Date.now().toString(36)}`;
  await prisma.venda.update({
    where: { id: venda.id },
    data: { refFiscal: ref, modeloFiscal: modelo, ambienteFiscal: cfg.ambiente, statusFiscal: "PROCESSANDO", mensagemFiscal: null },
  });
  let r: RespostaFocus;
  try {
    r = await enviarNota(modelo, ref, nota);
  } catch (e) {
    // Falha de rede: a nota pode ter chegado. Fica PROCESSANDO para consultar depois.
    await prisma.venda.update({
      where: { id: venda.id },
      data: { mensagemFiscal: `Sem resposta do emissor (${(e as Error).message}). Clique em Atualizar status.` },
    });
    throw new ErroNegocio("Não houve resposta do emissor. Clique em Atualizar status em alguns segundos.");
  }
  return gravar(venda.id, r);
}

export async function atualizarStatusNota(vendaId: number) {
  const venda = await carregarVenda(vendaId);
  if (!venda.refFiscal || !venda.modeloFiscal) throw new ErroNegocio("Esta venda ainda não teve nota enviada.");
  const r = await consultarNota(venda.modeloFiscal as ModeloFiscal, venda.refFiscal);
  return gravar(venda.id, r);
}

export async function cancelarNota(vendaId: number, justificativa: string) {
  const venda = await carregarVenda(vendaId);
  if (venda.statusFiscal !== "EMITIDA" || !venda.refFiscal || !venda.modeloFiscal) {
    throw new ErroNegocio("Só é possível cancelar uma nota já autorizada.");
  }
  const r = await cancelarNotaNoEmissor(venda.modeloFiscal as ModeloFiscal, venda.refFiscal, justificativa);
  if (r.statusFiscal !== "CANCELADA") {
    // Não altera o status: a nota continua válida. Mostra o motivo.
    throw new ErroNegocio(`A SEFAZ não cancelou a nota: ${r.mensagem ?? "motivo não informado"}.`);
  }
  return gravar(venda.id, r);
}
