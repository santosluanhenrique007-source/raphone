import { exigirUsuario } from "@/lib/auth";
import Link from "next/link";
import { Aviso, BotaoLink, Cabecalho, Vazio } from "@/components/ui";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function Lista({ searchParams }: { searchParams: Promise<{ q?: string; ok?: string }> }) {
  await exigirUsuario("CADASTROS");
  const { q, ok } = await searchParams;
  const busca = q?.trim();
  const itens = await prisma.fornecedor.findMany({
    where: busca
      ? { OR: [{ nome: { contains: busca } }, { cpfCnpj: { contains: busca } }, { telefone: { contains: busca } }] }
      : undefined,
    orderBy: { nome: "asc" },
    take: 200,
    include: { _count: { select: { movimentacoes: true } } },
  });
  return (
    <div>
      <Cabecalho titulo="Fornecedores" acoes={<BotaoLink href="/fornecedores/novo">Novo</BotaoLink>} />
      <Aviso ok={ok} />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={busca} className="input max-w-sm" placeholder="Buscar por nome, CPF/CNPJ ou telefone" />
        <button className="btn-sec">Buscar</button>
      </form>
      <div className="card p-0">
        {itens.length === 0 ? (
          <Vazio>Nenhum cadastro encontrado.</Vazio>
        ) : (
          <table className="tabela">
            <thead><tr><th>Nome</th><th>CPF/CNPJ</th><th>Telefone</th><th>E-mail</th><th>Entradas</th></tr></thead>
            <tbody>
              {itens.map((p) => (
                <tr key={p.id}>
                  <td><Link className="link" href={`/fornecedores/${p.id}`}>{p.nome}</Link></td>
                  <td>{p.cpfCnpj ?? "—"}</td>
                  <td>{p.telefone ?? "—"}</td>
                  <td>{p.email ?? "—"}</td>
                  <td>{p._count.movimentacoes}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
