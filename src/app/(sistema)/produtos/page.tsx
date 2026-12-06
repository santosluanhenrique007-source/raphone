import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Aviso, BotaoLink, Cabecalho, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";
import { pode } from "@/lib/constantes";

export const dynamic = "force-dynamic";

export default async function Produtos({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; categoria?: string; inativos?: string; ok?: string }>;
}) {
  const usuario = await exigirUsuario("VENDER");
  const verCustos = pode(usuario.papel, "VER_CUSTOS");
  const editar = pode(usuario.papel, "CADASTROS");
  const sp = await searchParams;
  const q = sp.q?.trim();
  const where: Prisma.ProdutoWhereInput = {
    ...(sp.inativos ? {} : { ativo: true }),
    ...(sp.categoria ? { categoriaId: Number(sp.categoria) } : {}),
    ...(q
      ? {
          OR: [
            { nome: { contains: q } },
            { sku: { contains: q } },
            { codigoBarras: q },
            { marca: { contains: q } },
            { seriais: { some: { serial: q } } },
          ],
        }
      : {}),
  };
  const [produtos, categorias] = await Promise.all([
    prisma.produto.findMany({ where, orderBy: { nome: "asc" }, take: 300, include: { categoria: true } }),
    prisma.categoria.findMany({ orderBy: { nome: "asc" } }),
  ]);

  return (
    <div>
      <Cabecalho
        titulo="Produtos"
        acoes={
          editar && (
            <>
              <BotaoLink href="/estoque/entrada" secundario>Entrada de mercadoria</BotaoLink>
              <BotaoLink href="/produtos/novo">Novo produto</BotaoLink>
            </>
          )
        }
      />
      <Aviso ok={sp.ok} />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={q} className="input max-w-sm" placeholder="Nome, SKU, código de barras ou IMEI" />
        <select name="categoria" defaultValue={sp.categoria ?? ""} className="input max-w-xs">
          <option value="">Todas as categorias</option>
          {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="inativos" defaultChecked={!!sp.inativos} /> incluir inativos
        </label>
        <button className="btn-sec">Filtrar</button>
      </form>
      <div className="card overflow-x-auto p-0">
        {produtos.length === 0 ? (
          <Vazio>Nenhum produto encontrado.{editar && <> <Link className="link" href="/produtos/novo">Cadastre o primeiro.</Link></>}</Vazio>
        ) : (
          <table className="tabela">
            <thead>
              <tr><th>SKU</th><th>Produto</th><th>Categoria</th>{verCustos && <th>Custo</th>}<th>Venda</th>{verCustos && <th>Margem</th>}<th>Estoque</th></tr>
            </thead>
            <tbody>
              {produtos.map((p) => {
                const margem = p.precoVenda ? ((p.precoVenda - p.precoCusto) / p.precoVenda) * 100 : 0;
                const baixo = p.estoqueAtual <= p.estoqueMinimo;
                return (
                  <tr key={p.id} className={p.ativo ? "" : "text-slate-400"}>
                    <td className="font-mono text-xs">{p.sku}</td>
                    <td>
                      {editar ? <Link className="link" href={`/produtos/${p.id}`}>{p.nome}</Link> : p.nome}
                      <div className="text-xs text-slate-500">
                        {[p.marca, p.tamanho, p.cor].filter(Boolean).join(" · ")}
                        {p.controlaSerial && " · IMEI/série"}
                      </div>
                    </td>
                    <td>{p.categoria?.nome ?? "—"}</td>
                    {verCustos && <td>{formatarReais(p.precoCusto)}</td>}
                    <td>{formatarReais(p.precoVenda)}</td>
                    {verCustos && <td>{margem.toFixed(0)}%</td>}
                    <td className={baixo ? "font-semibold text-red-600" : ""}>{p.estoqueAtual}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
