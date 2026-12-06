import { exigirUsuario } from "@/lib/auth";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { CamposPessoa } from "@/components/cadastro-pessoa";
import { prisma } from "@/lib/db";
import { mensagemDeErro } from "@/lib/form";
import { dadosPessoa } from "@/lib/pessoa";

async function criar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("CADASTROS");
  try {
    await prisma.fornecedor.create({ data: dadosPessoa(fd) });
  } catch (e) {
    redirect(`/fornecedores/novo?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/fornecedores");
  redirect("/fornecedores?ok=Fornecedor+cadastrado");
}

export default async function Novo({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await exigirUsuario("CADASTROS");
  const { erro } = await searchParams;
  return (
    <div className="max-w-2xl">
      <Cabecalho titulo="Novo fornecedor" />
      <Aviso erro={erro} />
      <form action={criar} className="card space-y-4">
        <CamposPessoa />
        <button className="btn">Salvar</button>
      </form>
    </div>
  );
}
