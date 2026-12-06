import Link from "next/link";
import { dataHora, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";

export default async function HistoricoFornecedor({ id }: { id: number }) {
  const entradas = await prisma.movimentacaoEstoque.findMany({
    where: { fornecedorId: id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { produto: true },
  });
  return (
    <section className="card">
      <h2 className="mb-3 font-semibold">Entradas de mercadoria</h2>
      {entradas.length === 0 ? (
        <Vazio>Nenhuma entrada registrada para este fornecedor.</Vazio>
      ) : (
        <table className="tabela">
          <thead><tr><th>Data</th><th>Produto</th><th>Qtd</th><th>Custo un.</th><th>Documento</th></tr></thead>
          <tbody>
            {entradas.map((m) => (
              <tr key={m.id}>
                <td>{dataHora(m.createdAt)}</td>
                <td><Link className="link" href={`/produtos/${m.produtoId}`}>{m.produto.nome}</Link></td>
                <td>{m.quantidade}</td>
                <td>{m.custoUnitario != null ? formatarReais(m.custoUnitario) : "—"}</td>
                <td>{m.documento ?? "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </section>
  );
}
