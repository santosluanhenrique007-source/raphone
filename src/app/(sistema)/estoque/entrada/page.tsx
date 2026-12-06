import { exigirUsuario } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { SelectProduto } from "@/components/select-produto";
import { prisma } from "@/lib/db";
import { normalizarSeriais, registrarEntrada } from "@/lib/estoque";
import { dinheiro, idOpcional, inteiro, mensagemDeErro, texto } from "@/lib/form";

export const dynamic = "force-dynamic";

async function lancar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("ESTOQUE");
  const produtoId = Number(fd.get("produtoId"));
  try {
    const seriais = normalizarSeriais(texto(fd, "seriais"));
    await registrarEntrada({
      produtoId,
      quantidade: seriais.length && !texto(fd, "quantidade") ? seriais.length : inteiro(fd, "quantidade"),
      custoUnitario: dinheiro(fd, "custoUnitario", "Custo unitário", null),
      fornecedorId: idOpcional(fd, "fornecedorId"),
      documento: texto(fd, "documento"),
      observacao: texto(fd, "observacao"),
      seriais,
      usuarioId: usuario.id,
    });
  } catch (e) {
    redirect(`/estoque/entrada?produto=${produtoId || ""}&erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/", "layout");
  redirect(`/produtos/${produtoId}?ok=Entrada+registrada`);
}

export default async function Entrada({ searchParams }: { searchParams: Promise<{ produto?: string; erro?: string }> }) {
  await exigirUsuario("ESTOQUE");
  const { produto, erro } = await searchParams;
  const fornecedores = await prisma.fornecedor.findMany({ orderBy: { nome: "asc" } });
  return (
    <div className="max-w-3xl">
      <Cabecalho titulo="Entrada de mercadoria" />
      <Aviso erro={erro} />
      <form action={lancar} className="card grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Produto *</label>
          <SelectProduto selecionado={produto ? Number(produto) : undefined} />
        </div>
        <div>
          <label className="label">Quantidade *</label>
          <input name="quantidade" type="number" min={1} className="input" placeholder="Para IMEI, pode deixar vazio" />
        </div>
        <div>
          <label className="label">Custo unitário (R$)</label>
          <input name="custoUnitario" className="input" inputMode="decimal" placeholder="Atualiza o custo médio" />
        </div>
        <div>
          <label className="label">Fornecedor</label>
          <select name="fornecedorId" className="input" defaultValue="">
            <option value="">—</option>
            {fornecedores.map((f) => <option key={f.id} value={f.id}>{f.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Nº da nota do fornecedor</label>
          <input name="documento" className="input" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">IMEI / números de série (um por linha) · só para produtos com controle de IMEI</label>
          <textarea name="seriais" rows={4} className="input font-mono" />
        </div>
        <div className="sm:col-span-2">
          <label className="label">Observação</label>
          <input name="observacao" className="input" />
        </div>
        <div><button className="btn">Registrar entrada</button></div>
      </form>
    </div>
  );
}
