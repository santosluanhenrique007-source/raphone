import { Cabecalho } from "@/components/ui";
import { prisma } from "@/lib/db";
import Pdv from "./pdv";

export const dynamic = "force-dynamic";

export default async function NovaVenda() {
  const clientes = await prisma.cliente.findMany({ orderBy: { nome: "asc" }, select: { id: true, nome: true, cpfCnpj: true } });
  return (
    <div>
      <Cabecalho titulo="Nova venda" />
      <Pdv clientes={clientes} />
    </div>
  );
}
