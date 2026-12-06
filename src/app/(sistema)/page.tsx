import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import { Aviso, Cabecalho, Indicador, Vazio, dataHora } from "@/components/ui";
import { formatarReais } from "@/lib/dinheiro";
import { prisma } from "@/lib/db";
import { FORMAS_PAGAMENTO, pode } from "@/lib/constantes";
import { redirect } from "next/navigation";
import {
  inicioDoDia,
  inicioDoMes,
  produtosEstoqueBaixo,
  resumoEstoque,
  resumoFaturamento,
} from "@/lib/relatorios";

export const dynamic = "force-dynamic";

export default async function Painel({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  // Vendedor cai direto no PDV, sem mensagem de erro.
  const usuario = await exigirUsuario();
  if (!pode(usuario.papel, "RELATORIOS")) redirect("/vendas/nova");
  const { erro } = await searchParams;
  const agora = new Date();
  const amanha = new Date(inicioDoDia().getTime() + 86_400_000);
  const [hoje, mes, estoque, baixo, ultimas] = await Promise.all([
    resumoFaturamento(inicioDoDia(), amanha),
    resumoFaturamento(inicioDoMes(), amanha),
    resumoEstoque(),
    produtosEstoqueBaixo(10),
    prisma.venda.findMany({ orderBy: { createdAt: "desc" }, take: 8, include: { cliente: true } }),
  ]);

  return (
    <div>
      <Cabecalho
        titulo="Painel"
        acoes={<Link href="/vendas/nova" className="btn">Nova venda</Link>}
      />
      <Aviso erro={erro} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Faturamento hoje" valor={formatarReais(hoje.faturamento)} detalhe={`${hoje.quantidadeVendas} venda(s)`} />
        <Indicador
          rotulo={`Faturamento ${agora.toLocaleString("pt-BR", { month: "long" })}`}
          valor={formatarReais(mes.faturamento)}
          detalhe={`Lucro bruto ${formatarReais(mes.lucroBruto)}`}
        />
        <Indicador rotulo="Ticket médio (mês)" valor={formatarReais(mes.ticketMedio)} detalhe={`${mes.quantidadeVendas} venda(s)`} />
        <Indicador
          rotulo="Estoque (preço de venda)"
          valor={formatarReais(estoque.valorVenda)}
          detalhe={`${estoque.unidades} un. · custo ${formatarReais(estoque.valorCusto)}`}
        />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card">
          <h2 className="mb-3 font-semibold">Estoque baixo ({estoque.abaixoDoMinimo})</h2>
          {baixo.length === 0 ? (
            <Vazio>Nenhum produto abaixo do estoque mínimo.</Vazio>
          ) : (
            <table className="tabela">
              <thead><tr><th>Produto</th><th>Atual</th><th>Mínimo</th></tr></thead>
              <tbody>
                {baixo.map((p) => (
                  <tr key={p.id}>
                    <td><Link className="link" href={`/produtos/${p.id}`}>{p.nome}</Link></td>
                    <td className={p.estoqueAtual <= 0 ? "font-semibold text-red-600" : ""}>{p.estoqueAtual}</td>
                    <td>{p.estoqueMinimo}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Últimas vendas</h2>
          {ultimas.length === 0 ? (
            <Vazio>Nenhuma venda ainda.</Vazio>
          ) : (
            <table className="tabela">
              <thead><tr><th>#</th><th>Data</th><th>Cliente</th><th>Pagamento</th><th>Total</th></tr></thead>
              <tbody>
                {ultimas.map((v) => (
                  <tr key={v.id} className={v.status === "CANCELADA" ? "text-slate-400 line-through" : ""}>
                    <td><Link className="link" href={`/vendas/${v.id}`}>{v.id}</Link></td>
                    <td>{dataHora(v.createdAt)}</td>
                    <td>{v.cliente?.nome ?? "Consumidor"}</td>
                    <td>{FORMAS_PAGAMENTO[v.formaPagamento as keyof typeof FORMAS_PAGAMENTO] ?? v.formaPagamento}</td>
                    <td>{formatarReais(v.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>
    </div>
  );
}
