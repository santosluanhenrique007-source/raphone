import Link from "next/link";
import { dataHora, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";

export default async function HistoricoCliente({ id }: { id: number }) {
  const vendas = await prisma.venda.findMany({
    where: { clienteId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
  });
  const total = vendas.filter((v) => v.status === "CONCLUIDA").reduce((s, v) => s + v.total, 0);
  return (
    <section className="card">
      <h2 className="mb-3 font-semibold">Compras · total {formatarReais(total)}</h2>
      {vendas.length === 0 ? (
        <Vazio>Nenhuma compra registrada.</Vazio>
      ) : (
        <table className="tabela">
          <thead><tr><th>Venda</th><th>Data</th><th>Status</th><th>Total</th></tr></thead>
          <tbody>
            {vendas.map((v) => (
              <tr key={v.id}>
                <td><Link className="link" href={`/vendas/${v.id}`}>#{v.id}</Link></td>
                <td>{dataHora(v.createdAt)}</td>
                <td>{v.status === "CANCELADA" ? "Cancelada" : "Concluída"}</td>
                <td>{formatarReais(v.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
