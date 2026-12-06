import { redirect } from "next/navigation";
import { Aviso } from "@/components/ui";
import { prisma } from "@/lib/db";
import { telaInicial, usuarioAtual } from "@/lib/auth";
import { configuracaoLoja } from "@/lib/loja";
import { criarPrimeiroUsuario, entrar } from "./acoes";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ erro?: string }> }) {
  const { erro } = await searchParams;
  const u = await usuarioAtual();
  if (u) redirect(telaInicial(u.papel));
  const [loja, totalUsuarios] = await Promise.all([configuracaoLoja(), prisma.usuario.count()]);
  const primeiroAcesso = totalUsuarios === 0;

  return (
    <div className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm">
        {loja.logoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={loja.logoUrl} alt={loja.nomeFantasia} className="mx-auto mb-3 h-32 w-32 object-contain" />
        )}
        <h1 className="mb-1 text-center text-2xl font-bold">{loja.nomeFantasia}</h1>
        <p className="mb-6 text-center text-sm text-slate-500">
          {primeiroAcesso ? "Primeiro acesso: crie o usuário do dono da loja." : "Entre com seu usuário e senha."}
        </p>
        <Aviso erro={erro} />
        <form action={primeiroAcesso ? criarPrimeiroUsuario : entrar} className="card space-y-4">
          {primeiroAcesso && (
            <div>
              <label className="label">Seu nome</label>
              <input name="nome" className="input" required />
            </div>
          )}
          <div>
            <label className="label">Usuário</label>
            <input name="login" className="input" autoComplete="username" autoCapitalize="none" required />
          </div>
          <div>
            <label className="label">Senha{primeiroAcesso ? " (mínimo 8 caracteres)" : ""}</label>
            <input name="senha" type="password" className="input" autoComplete={primeiroAcesso ? "new-password" : "current-password"} required />
          </div>
          <button className="btn w-full">{primeiroAcesso ? "Criar e entrar" : "Entrar"}</button>
        </form>
      </div>
    </div>
  );
}
