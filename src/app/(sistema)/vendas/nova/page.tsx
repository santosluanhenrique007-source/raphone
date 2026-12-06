import { exigirUsuario } from "@/lib/auth";
import { Aviso, Cabecalho } from "@/components/ui";
import { prisma } from "@/lib/db";
import Pdv from "./pdv";
import { configuracaoLoja } from "@/lib/loja";
import { configuracaoFocus } from "@/lib/fiscal/focus";

export const dynamic = "force-dynamic";

export default async function NovaVenda({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  await exigirUsuario("VENDER");
  const { erro } = await searchParams;
  const clientes = await prisma.cliente.findMany({ orderBy: { nome: "asc" }, select: { id: true, nome: true, cpfCnpj: true } });
  return (
    <div>
      <Cabecalho titulo="Nova venda" />
      <Aviso erro={erro} />
      <Pdv clientes={clientes} emissorAtivo={!!configuracaoFocus()} modeloPadrao={(await configuracaoLoja()).modeloFiscalPadrao} />
    </div>
  );
}
