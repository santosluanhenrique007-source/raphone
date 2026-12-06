import { exigirUsuario } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { CamposProduto } from "@/components/campos-produto";
import { prisma } from "@/lib/db";
import { mensagemDeErro } from "@/lib/form";
import { dadosProduto } from "@/lib/produto-form";

export const dynamic = "force-dynamic";

async function criar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("CADASTROS");
  let id: number;
  try {
    id = (await prisma.produto.create({ data: dadosProduto(fd) })).id;
  } catch (e) {
    redirect(`/produtos/novo?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/produtos");
  redirect(`/produtos/${id}?ok=${encodeURIComponent("Produto cadastrado. Agora lance a entrada de estoque.")}`);
}

export default async function NovoProduto({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await exigirUsuario("CADASTROS");
  const { erro } = await searchParams;
  const categorias = await prisma.categoria.findMany({ orderBy: { nome: "asc" } });
  return (
    <div className="max-w-4xl">
      <Cabecalho titulo="Novo produto" />
      <Aviso erro={erro} />
      <form action={criar} className="card space-y-6">
        <CamposProduto categorias={categorias} />
        <button className="btn">Salvar produto</button>
      </form>
    </div>
  );
}
