import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import { Aviso, BotaoLink, Cabecalho, dataHora, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";
import { TIPOS_MOVIMENTACAO } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Estoque({ searchParams }: { searchParams: Promise<{ tipo?: string; ok?: string }> }) {
  await exigirUsuario("ESTOQUE");
  const { tipo, ok } = await searchParams;
  const movs = await prisma.movimentacaoEstoque.findMany({
    where: tipo ? { tipo } : undefined,
    orderBy: { createdAt: "desc" },
    take: 200,
    include: { produto: true, fornecedor: true },
  });
  return (
    <div>
      <Cabecalho
        titulo="Movimentações de estoque"
        acoes={
          <>
            <BotaoLink href="/estoque/ajuste" secundario>Saída / ajuste</BotaoLink>
            <BotaoLink href="/estoque/entrada">Entrada de mercadoria</BotaoLink>
          </>
        }
      />
      <Aviso ok={ok} />
      <div className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link className={!tipo ? "btn" : "btn-sec"} href="/estoque">Todas</Link>
        {Object.entries(TIPOS_MOVIMENTACAO).map(([k, v]) => (
          <Link key={k} className={tipo === k ? "btn" : "btn-sec"} href={`/estoque?tipo=${k}`}>{v}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto p-0">
        {movs.length === 0 ? (
          <Vazio>Nenhuma movimentação.</Vazio>
        ) : (
          <table className="tabela">
            <thead><tr><th>Data</th><th>Produto</th><th>Tipo</th><th>Qtd</th><th>Saldo</th><th>Origem</th><th>Obs.</th></tr></thead>
            <tbody>
              {movs.map((m) => (
                <tr key={m.id}>
                  <td>{dataHora(m.createdAt)}</td>
                  <td><Link className="link" href={`/produtos/${m.produtoId}`}>{m.produto.nome}</Link></td>
                  <td>{TIPOS_MOVIMENTACAO[m.tipo as keyof typeof TIPOS_MOVIMENTACAO] ?? m.tipo}</td>
                  <td className={m.quantidade > 0 ? "text-green-700" : "text-red-600"}>{m.quantidade > 0 ? `+${m.quantidade}` : m.quantidade}</td>
                  <td>{m.estoqueApos}</td>
                  <td>
                    {m.vendaId ? <Link className="link" href={`/vendas/${m.vendaId}`}>Venda #{m.vendaId}</Link> : m.fornecedor?.nome ?? "—"}
                    {m.documento && <span className="text-xs text-slate-500"> · doc {m.documento}</span>}
                  </td>
                  <td className="text-xs">{m.observacao ?? ""}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
