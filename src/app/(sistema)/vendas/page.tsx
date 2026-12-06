import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import { BotaoLink, Cabecalho, dataHora, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";
import { FORMAS_PAGAMENTO, STATUS_FISCAL } from "@/lib/constantes";

export const dynamic = "force-dynamic";

function dataInput(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default async function Vendas({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  const usuario = await exigirUsuario("VENDER");
  const sp = await searchParams;
  const hoje = new Date();
  const de = sp.de ?? dataInput(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const ate = sp.ate ?? dataInput(hoje);
  const inicio = new Date(`${de}T00:00:00`);
  const fim = new Date(`${ate}T23:59:59.999`);

  const vendas = await prisma.venda.findMany({
    where: { createdAt: { gte: inicio, lte: fim } },
    orderBy: { createdAt: "desc" },
    include: { cliente: true, _count: { select: { itens: true } } },
    take: 500,
  });
  const concluidas = vendas.filter((v) => v.status === "CONCLUIDA");
  const total = concluidas.reduce((s, v) => s + v.total, 0);

  return (
    <div>
      <Cabecalho titulo="Vendas" acoes={<BotaoLink href="/vendas/nova">Nova venda</BotaoLink>} />
      <form className="mb-4 flex flex-wrap items-end gap-2">
        <div><label className="label">De</label><input type="date" name="de" defaultValue={de} className="input" /></div>
        <div><label className="label">Até</label><input type="date" name="ate" defaultValue={ate} className="input" /></div>
        <button className="btn-sec">Filtrar</button>
        <div className="ml-auto text-sm">
          {concluidas.length} venda(s) concluída(s) · <b>{formatarReais(total)}</b>
        </div>
      </form>
      <div className="card overflow-x-auto p-0">
        {vendas.length === 0 ? (
          <Vazio>Nenhuma venda no período.</Vazio>
        ) : (
          <table className="tabela">
            <thead><tr><th>#</th><th>Data</th><th>Cliente</th><th>Itens</th><th>Pagamento</th><th>Nota fiscal</th><th>Status</th><th>Total</th></tr></thead>
            <tbody>
              {vendas.map((v) => (
                <tr key={v.id} className={v.status === "CANCELADA" ? "text-slate-400" : ""}>
                  <td><Link className="link" href={`/vendas/${v.id}`}>{v.id}</Link></td>
                  <td>{dataHora(v.createdAt)}</td>
                  <td>{v.cliente?.nome ?? "Consumidor"}</td>
                  <td>{v._count.itens}</td>
                  <td>{FORMAS_PAGAMENTO[v.formaPagamento as keyof typeof FORMAS_PAGAMENTO] ?? v.formaPagamento}{v.parcelas > 1 ? ` ${v.parcelas}x` : ""}</td>
                  <td>{STATUS_FISCAL[v.statusFiscal as keyof typeof STATUS_FISCAL] ?? v.statusFiscal}</td>
                  <td>{v.status === "CANCELADA" ? "Cancelada" : "Concluída"}</td>
                  <td className="font-medium">{formatarReais(v.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
