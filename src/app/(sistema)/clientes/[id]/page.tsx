import { exigirUsuario } from "@/lib/auth";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho } from "@/components/ui";
import { CamposPessoa } from "@/components/cadastro-pessoa";
import { prisma } from "@/lib/db";
import { mensagemDeErro } from "@/lib/form";
import { dadosPessoa } from "@/lib/pessoa";
import HistoricoCliente from "./historico";

export const dynamic = "force-dynamic";

async function salvar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("CLIENTES");
  const id = Number(fd.get("id"));
  try {
    await prisma.cliente.update({ where: { id }, data: dadosPessoa(fd) });
  } catch (e) {
    redirect(`/clientes/${id}?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/clientes");
  redirect(`/clientes/${id}?ok=Salvo`);
}

export default async function Editar({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  await exigirUsuario("CLIENTES");
  const { id } = await params;
  const { erro, ok } = await searchParams;
  const item = await prisma.cliente.findUnique({ where: { id: Number(id) } });
  if (!item) notFound();
  return (
    <div className="max-w-4xl">
      <Cabecalho titulo={item.nome} />
      <Aviso erro={erro} ok={ok} />
      <form action={salvar} className="card mb-6 space-y-4">
        <input type="hidden" name="id" value={item.id} />
        <CamposPessoa valores={item} />
        <button className="btn">Salvar alterações</button>
      </form>
      <HistoricoCliente id={item.id} />
    </div>
  );
}
