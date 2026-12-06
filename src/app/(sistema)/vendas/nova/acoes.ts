"use server";

import { revalidatePath } from "next/cache";
import { registrarVenda, type ItemCarrinho } from "@/lib/vendas";
import { mensagemDeErro } from "@/lib/form";
import { exigirUsuario } from "@/lib/auth";
import { pode } from "@/lib/constantes";
import { emitirNota } from "@/lib/fiscal/notas";

export async function finalizarVenda(dados: {
  itens: ItemCarrinho[];
  clienteId: number | null;
  desconto: number;
  formaPagamento: string;
  parcelas: number;
  observacao: string | null;
  nota: "NFCE" | "NFE" | null;
}): Promise<{ ok: true; vendaId: number; avisoNota?: string } | { ok: false; erro: string }> {
  const usuario = await exigirUsuario("VENDER");
  const { nota, ...venda } = dados;
  let vendaId: number;
  try {
    vendaId = (await registrarVenda({ ...venda, usuarioId: usuario.id })).id;
  } catch (e) {
    return { ok: false, erro: mensagemDeErro(e) };
  }
  revalidatePath("/", "layout");

  // A venda já está gravada. Se a nota falhar, a venda continua e a nota pode ser reemitida depois.
  if (nota && pode(usuario.papel, "EMITIR_NOTA")) {
    try {
      const v = await emitirNota(vendaId, nota === "NFE" ? "NFE" : "NFCE");
      if (v.statusFiscal === "ERRO") return { ok: true, vendaId, avisoNota: `Nota rejeitada: ${v.mensagemFiscal ?? ""}` };
    } catch (e) {
      return { ok: true, vendaId, avisoNota: mensagemDeErro(e) };
    }
  }
  return { ok: true, vendaId };
}
