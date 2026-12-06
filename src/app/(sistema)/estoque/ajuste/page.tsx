import { exigirUsuario } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { SelectProduto } from "@/components/select-produto";
import { normalizarSeriais, registrarSaidaOuAjuste } from "@/lib/estoque";
import { inteiro, mensagemDeErro, obrigatorio, texto } from "@/lib/form";

export const dynamic = "force-dynamic";

async function lancar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("ESTOQUE");
  const produtoId = Number(fd.get("produtoId"));
  try {
    const tipo = fd.get("tipo") === "AJUSTE" ? "AJUSTE" : "SAIDA";
    await registrarSaidaOuAjuste({
      produtoId,
      tipo,
      quantidade: inteiro(fd, "quantidade", -1),
      observacao: obrigatorio(fd, "observacao", "Motivo"),
      seriais: normalizarSeriais(texto(fd, "seriais")),
      usuarioId: usuario.id,
    });
  } catch (e) {
    redirect(`/estoque/ajuste?produto=${produtoId || ""}&erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/", "layout");
  redirect(`/produtos/${produtoId}?ok=Estoque+atualizado`);
}

export default async function Ajuste({ searchParams }: { searchParams: Promise<{ produto?: string; erro?: string }> }) {
  await exigirUsuario("ESTOQUE");
  const { produto, erro } = await searchParams;
  return (
    <div className="max-w-3xl">
      <Cabecalho titulo="Saída manual / ajuste de inventário" />
      <Aviso erro={erro} />
      <form action={lancar} className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Produto *</label>
          <SelectProduto selecionado={produto ? Number(produto) : undefined} />
        </div>
        <div>
          <label className="label">Tipo</label>
          <select name="tipo" className="input">
            <option value="SAIDA">Saída (perda, defeito, troca, uso interno)</option>
            <option value="AJUSTE">Ajuste de inventário (informar quantidade contada)</option>
          </select>
        </div>
        <div>
          <label className="label">Quantidade *</label>
          <input name="quantidade" type="number" min={0} className="input" required />
        </div>
        <div className="sm:col-span-2">
          <label className="label">IMEI / séries que saíram (um por linha) · só para produtos com IMEI</label>
          <textarea name="seriais" rows={3} className="input font-mono" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Motivo *</label>
          <input name="observacao" className="input" required />
        </div>
        <div><button className="btn">Registrar</button></div>
      </form>
    </div>
  );
}
