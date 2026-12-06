import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho, dataHora, Vazio } from "@/components/ui";
import { CamposProduto } from "@/components/campos-produto";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";
import { TIPOS_MOVIMENTACAO } from "@/lib/constantes";
import { mensagemDeErro } from "@/lib/form";
import { dadosProduto } from "@/lib/produto-form";

export const dynamic = "force-dynamic";

async function salvar(fd: FormData) {
  "use server";
  const usuario = await exigirUsuario("CADASTROS");
  const id = Number(fd.get("id"));
  try {
    await prisma.produto.update({
      where: { id },
      data: { ...dadosProduto(fd), ativo: fd.get("ativo") === "on" },
    });
  } catch (e) {
    redirect(`/produtos/${id}?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/produtos");
  redirect(`/produtos/${id}?ok=Produto+salvo`);
}

export default async function EditarProduto({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string }>;
}) {
  await exigirUsuario("CADASTROS");
  const { id } = await params;
  const { erro, ok } = await searchParams;
  const produto = await prisma.produto.findUnique({ where: { id: Number(id) } });
  if (!produto) notFound();
  const [categorias, movimentacoes, seriais] = await Promise.all([
    prisma.categoria.findMany({ orderBy: { nome: "asc" } }),
    prisma.movimentacaoEstoque.findMany({
      where: { produtoId: produto.id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { fornecedor: true },
    }),
    produto.controlaSerial
      ? prisma.itemSerial.findMany({ where: { produtoId: produto.id }, orderBy: { createdAt: "desc" }, take: 200 })
      : Promise.resolve([]),
  ]);

  return (
    <div className="max-w-5xl">
      <Cabecalho
        titulo={produto.nome}
        acoes={
          <>
            <Link className="btn-sec" href={`/estoque/entrada?produto=${produto.id}`}>Entrada</Link>
            <Link className="btn-sec" href={`/estoque/ajuste?produto=${produto.id}`}>Saída / ajuste</Link>
          </>
        }
      />
      <Aviso erro={erro} ok={ok} />
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        <div className="card"><div className="label">Em estoque</div><div className="text-2xl font-semibold">{produto.estoqueAtual} {produto.unidade}</div></div>
        <div className="card"><div className="label">Valor em estoque (venda)</div><div className="text-2xl font-semibold">{formatarReais(produto.estoqueAtual * produto.precoVenda)}</div></div>
        <div className="card"><div className="label">Custo médio</div><div className="text-2xl font-semibold">{formatarReais(produto.precoCusto)}</div></div>
      </div>

      <form action={salvar} className="card mb-6 space-y-6">
        <input type="hidden" name="id" value={produto.id} />
        <CamposProduto categorias={categorias} produto={produto} />
        <button className="btn">Salvar alterações</button>
      </form>

      {produto.controlaSerial && (
        <section className="card mb-6">
          <h2 className="mb-3 font-semibold">IMEI / números de série</h2>
          {seriais.length === 0 ? (
            <Vazio>Nenhum IMEI cadastrado. Lance uma entrada de estoque.</Vazio>
          ) : (
            <div className="flex flex-wrap gap-2">
              {seriais.map((s) => (
                <span
                  key={s.id}
                  className={`rounded px-2 py-1 font-mono text-xs ${
                    s.status === "EM_ESTOQUE" ? "bg-green-100 text-green-800" : "bg-slate-100 text-slate-500 line-through"
                  }`}
                  title={s.status}
                >
                  {s.serial}
                </span>
              ))}
            </div>
          )}
        </section>
      )}

      <section className="card">
        <h2 className="mb-3 font-semibold">Histórico de movimentações</h2>
        {movimentacoes.length === 0 ? (
          <Vazio>Nenhuma movimentação.</Vazio>
        ) : (
          <table className="tabela">
            <thead><tr><th>Data</th><th>Tipo</th><th>Qtd</th><th>Saldo</th><th>Origem</th><th>Obs.</th></tr></thead>
            <tbody>
              {movimentacoes.map((m) => (
                <tr key={m.id}>
                  <td>{dataHora(m.createdAt)}</td>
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
      </section>
    </div>
  );
}
