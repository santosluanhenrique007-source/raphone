"use server";

import { revalidatePath } from "next/cache";
import { registrarVenda, type ItemCarrinho } from "@/lib/vendas";
import { mensagemDeErro } from "@/lib/form";

export async function finalizarVenda(dados: {
  itens: ItemCarrinho[];
  clienteId: number | null;
  desconto: number;
  formaPagamento: string;
  parcelas: number;
  observacao: string | null;
}): Promise<{ ok: true; vendaId: number } | { ok: false; erro: string }> {
  try {
    const venda = await registrarVenda(dados);
    revalidatePath("/", "layout");
    return { ok: true, vendaId: venda.id };
  } catch (e) {
    return { ok: false, erro: mensagemDeErro(e) };
  }
}
