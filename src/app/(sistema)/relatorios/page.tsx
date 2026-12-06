import { exigirUsuario } from "@/lib/auth";
import { Cabecalho, Indicador, Vazio } from "@/components/ui";
import { formatarReais } from "@/lib/dinheiro";
import { FORMAS_PAGAMENTO } from "@/lib/constantes";
import {
  faturamentoPorCategoria,
  faturamentoPorFormaPagamento,
  maisVendidos,
  resumoFaturamento,
} from "@/lib/relatorios";

export const dynamic = "force-dynamic";

function dataInput(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function Barras({ linhas }: { linhas: { rotulo: string; valor: number; extra?: string }[] }) {
  if (!linhas.length) return <Vazio>Sem vendas no período.</Vazio>;
  const max = Math.max(...linhas.map((l) => l.valor), 1);
  return (
    <ul className="space-y-2">
      {linhas.map((l) => (
        <li key={l.rotulo} className="text-sm">
          <div className="flex justify-between">
            <span>{l.rotulo}{l.extra && <span className="text-xs text-slate-500"> · {l.extra}</span>}</span>
            <span className="font-medium">{formatarReais(l.valor)}</span>
          </div>
          <div className="mt-1 h-2 rounded bg-slate-100">
            <div className="h-2 rounded bg-blue-600" style={{ width: `${(l.valor / max) * 100}%` }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

export default async function Relatorios({ searchParams }: { searchParams: Promise<{ de?: string; ate?: string }> }) {
  await exigirUsuario("RELATORIOS");
  const sp = await searchParams;
  const hoje = new Date();
  const de = sp.de ?? dataInput(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
  const ate = sp.ate ?? dataInput(hoje);
  const inicio = new Date(`${de}T00:00:00`);
  const fim = new Date(new Date(`${ate}T00:00:00`).getTime() + 86_400_000);

  const [resumo, porForma, porCategoria, top] = await Promise.all([
    resumoFaturamento(inicio, fim),
    faturamentoPorFormaPagamento(inicio, fim),
    faturamentoPorCategoria(inicio, fim),
    maisVendidos(inicio, fim, 10),
  ]);
  const margem = resumo.faturamento ? (resumo.lucroBruto / resumo.faturamento) * 100 : 0;

  return (
    <div>
      <Cabecalho titulo="Relatórios de faturamento" />
      <form className="mb-5 flex flex-wrap items-end gap-2">
        <div><label className="label">De</label><input type="date" name="de" defaultValue={de} className="input" /></div>
        <div><label className="label">Até</label><input type="date" name="ate" defaultValue={ate} className="input" /></div>
        <button className="btn-sec">Atualizar</button>
      </form>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Indicador rotulo="Faturamento" valor={formatarReais(resumo.faturamento)} detalhe={`${resumo.quantidadeVendas} venda(s)`} />
        <Indicador rotulo="Custo das mercadorias" valor={formatarReais(resumo.custo)} />
        <Indicador rotulo="Lucro bruto" valor={formatarReais(resumo.lucroBruto)} detalhe={`Margem ${margem.toFixed(1)}%`} />
        <Indicador rotulo="Ticket médio" valor={formatarReais(resumo.ticketMedio)} detalhe={`Descontos ${formatarReais(resumo.descontos)}`} />
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <section className="card">
          <h2 className="mb-3 font-semibold">Por forma de pagamento</h2>
          <Barras
            linhas={porForma.map((f) => ({
              rotulo: FORMAS_PAGAMENTO[f.formaPagamento as keyof typeof FORMAS_PAGAMENTO] ?? f.formaPagamento,
              valor: f.total,
              extra: `${f.vendas} venda(s)`,
            }))}
          />
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Por categoria</h2>
          <Barras linhas={porCategoria.map((c) => ({ rotulo: c.categoria, valor: c.total }))} />
        </section>
        <section className="card">
          <h2 className="mb-3 font-semibold">Mais vendidos</h2>
          <Barras linhas={top.map((t) => ({ rotulo: t.produto?.nome ?? "?", valor: t.total, extra: `${t.quantidade} un.` }))} />
        </section>
      </div>
    </div>
  );
}
