import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirUsuario, gerarHashSenha } from "@/lib/auth";
import { Aviso, Cabecalho, dataHora } from "@/components/ui";
import { prisma } from "@/lib/db";
import { PAPEIS } from "@/lib/constantes";
import { ErroNegocio } from "@/lib/erros";
import { mensagemDeErro, obrigatorio, texto } from "@/lib/form";

export const dynamic = "force-dynamic";

async function criar(fd: FormData) {
  "use server";
  await exigirUsuario("USUARIOS");
  try {
    const senha = obrigatorio(fd, "senha", "Senha");
    if (senha.length < 8) throw new ErroNegocio("A senha precisa ter pelo menos 8 caracteres.");
    const papel = texto(fd, "papel") ?? "VENDEDOR";
    if (!(papel in PAPEIS)) throw new ErroNegocio("Papel inválido.");
    await prisma.usuario.create({
      data: {
        nome: obrigatorio(fd, "nome", "Nome"),
        login: obrigatorio(fd, "login", "Usuário").toLowerCase(),
        senhaHash: await gerarHashSenha(senha),
        papel,
      },
    });
  } catch (e) {
    redirect(`/usuarios?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/usuarios");
  redirect("/usuarios?ok=Usu%C3%A1rio+criado");
}

async function alterar(fd: FormData) {
  "use server";
  const eu = await exigirUsuario("USUARIOS");
  const id = Number(fd.get("id"));
  try {
    const acao = fd.get("acao");
    if (acao === "senha") {
      const senha = obrigatorio(fd, "novaSenha", "Nova senha");
      if (senha.length < 8) throw new ErroNegocio("A senha precisa ter pelo menos 8 caracteres.");
      await prisma.$transaction([
        prisma.usuario.update({ where: { id }, data: { senhaHash: await gerarHashSenha(senha) } }),
        prisma.sessao.deleteMany({ where: { usuarioId: id } }),
      ]);
    } else if (acao === "ativo") {
      if (id === eu.id) throw new ErroNegocio("Você não pode desativar o seu próprio usuário.");
      const u = await prisma.usuario.findUniqueOrThrow({ where: { id } });
      await prisma.$transaction([
        prisma.usuario.update({ where: { id }, data: { ativo: !u.ativo } }),
        prisma.sessao.deleteMany({ where: { usuarioId: id } }),
      ]);
    } else if (acao === "papel") {
      const papel = texto(fd, "papel") ?? "";
      if (!(papel in PAPEIS)) throw new ErroNegocio("Papel inválido.");
      if (id === eu.id && papel !== "DONO") throw new ErroNegocio("Você não pode tirar o seu próprio acesso de dono.");
      await prisma.usuario.update({ where: { id }, data: { papel } });
    }
  } catch (e) {
    redirect(`/usuarios?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/usuarios");
  redirect("/usuarios?ok=Altera%C3%A7%C3%A3o+salva");
}

export default async function Usuarios({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  const eu = await exigirUsuario("USUARIOS");
  const { erro, ok } = await searchParams;
  const usuarios = await prisma.usuario.findMany({
    orderBy: [{ ativo: "desc" }, { nome: "asc" }],
    include: { _count: { select: { vendas: true } } },
  });

  return (
    <div className="max-w-5xl">
      <Cabecalho titulo="Usuários" />
      <Aviso erro={erro} ok={ok} />
      <div className="card mb-6 text-sm text-slate-600">
        <b>Dono:</b> tudo, inclusive usuários e configurações. <b>Gerente:</b> tudo menos usuários e configurações.{" "}
        <b>Vendedor:</b> PDV, vendas, clientes, consulta de produtos e emissão de nota; não vê custos, lucro nem relatórios, e não mexe no estoque.
      </div>
      <form action={criar} className="card mb-6 grid gap-3 sm:grid-cols-5 sm:items-end">
        <div className="sm:col-span-2"><label className="label">Nome</label><input name="nome" className="input" required /></div>
        <div><label className="label">Usuário</label><input name="login" className="input" autoCapitalize="none" required /></div>
        <div><label className="label">Senha (mín. 8)</label><input name="senha" type="password" className="input" autoComplete="new-password" required /></div>
        <div>
          <label className="label">Papel</label>
          <select name="papel" className="input" defaultValue="VENDEDOR">
            {Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div><button className="btn">Adicionar usuário</button></div>
      </form>
      <div className="card overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Nome</th><th>Usuário</th><th>Papel</th><th>Vendas</th><th>Criado em</th><th>Nova senha</th><th /></tr></thead>
          <tbody>
            {usuarios.map((u) => (
              <tr key={u.id} className={u.ativo ? "" : "text-slate-400"}>
                <td>{u.nome}{u.id === eu.id && " (você)"}</td>
                <td className="font-mono text-xs">{u.login}</td>
                <td>
                  <form action={alterar} className="flex gap-1">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="acao" value="papel" />
                    <select name="papel" defaultValue={u.papel} className="input py-1">
                      {Object.entries(PAPEIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                    </select>
                    <button className="btn-sec px-2 py-1">ok</button>
                  </form>
                </td>
                <td>{u._count.vendas}</td>
                <td>{dataHora(u.createdAt)}</td>
                <td>
                  <form action={alterar} className="flex gap-1">
                    <input type="hidden" name="id" value={u.id} />
                    <input type="hidden" name="acao" value="senha" />
                    <input name="novaSenha" type="password" className="input py-1" autoComplete="new-password" required />
                    <button className="btn-sec px-2 py-1">trocar</button>
                  </form>
                </td>
                <td>
                  {u.id !== eu.id && (
                    <form action={alterar}>
                      <input type="hidden" name="id" value={u.id} />
                      <input type="hidden" name="acao" value="ativo" />
                      <button className="link">{u.ativo ? "desativar" : "reativar"}</button>
                    </form>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
