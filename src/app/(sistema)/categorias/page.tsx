import { exigirUsuario } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { prisma } from "@/lib/db";
import { TIPOS_CATEGORIA } from "@/lib/constantes";
import { mensagemDeErro, obrigatorio, texto } from "@/lib/form";

export const dynamic = "force-dynamic";

async function criarCategoria(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("CADASTROS");
  try {
    await prisma.categoria.create({
      data: { nome: obrigatorio(fd, "nome", "Nome"), tipo: texto(fd, "tipo") ?? "OUTRO" },
    });
  } catch (e) {
    redirect(`/categorias?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/categorias");
  redirect("/categorias?ok=Categoria+criada");
}

export default async function Categorias({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  await exigirUsuario("CADASTROS");
  const { erro, ok } = await searchParams;
  const categorias = await prisma.categoria.findMany({
    orderBy: { nome: "asc" },
    include: { _count: { select: { produtos: true } } },
  });
  return (
    <div className="max-w-3xl">
      <Cabecalho titulo="Categorias" />
      <Aviso erro={erro} ok={ok} />
      <form action={criarCategoria} className="card mb-6 flex flex-wrap items-end gap-3">
        <div className="flex-1">
          <label className="label">Nome</label>
          <input name="nome" className="input" placeholder="Ex.: Smartphones" required />
        </div>
        <div>
          <label className="label">Tipo</label>
          <select name="tipo" className="input">
            {Object.entries(TIPOS_CATEGORIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <button className="btn">Adicionar</button>
      </form>
      <div className="card p-0">
        <table className="tabela">
          <thead><tr><th>Nome</th><th>Tipo</th><th>Produtos</th></tr></thead>
          <tbody>
            {categorias.map((c) => (
              <tr key={c.id}>
                <td>{c.nome}</td>
                <td>{TIPOS_CATEGORIA[c.tipo as keyof typeof TIPOS_CATEGORIA] ?? c.tipo}</td>
                <td>{c._count.produtos}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
