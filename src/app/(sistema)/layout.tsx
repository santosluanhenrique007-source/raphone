import Link from "next/link";
import { exigirUsuario } from "@/lib/auth";
import { configuracaoLoja } from "@/lib/loja";
import { PAPEIS, pode, type Permissao } from "@/lib/constantes";
import { sair } from "@/app/login/acoes";

export const dynamic = "force-dynamic";

const menu: { href: string; rotulo: string; permissao: Permissao }[] = [
  { href: "/", rotulo: "Painel", permissao: "RELATORIOS" },
  { href: "/vendas/nova", rotulo: "Nova venda (PDV)", permissao: "VENDER" },
  { href: "/vendas", rotulo: "Vendas", permissao: "VENDER" },
  { href: "/produtos", rotulo: "Produtos", permissao: "VENDER" },
  { href: "/estoque", rotulo: "Estoque", permissao: "ESTOQUE" },
  { href: "/clientes", rotulo: "Clientes", permissao: "CLIENTES" },
  { href: "/fornecedores", rotulo: "Fornecedores", permissao: "CADASTROS" },
  { href: "/categorias", rotulo: "Categorias", permissao: "CADASTROS" },
  { href: "/relatorios", rotulo: "Relatórios", permissao: "RELATORIOS" },
  { href: "/usuarios", rotulo: "Usuários", permissao: "USUARIOS" },
  { href: "/configuracoes", rotulo: "Configurações", permissao: "CONFIGURACAO" },
];

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const [usuario, loja] = await Promise.all([exigirUsuario(), configuracaoLoja()]);
  return (
    <div className="flex min-h-screen">
      <aside className="flex w-56 shrink-0 flex-col bg-neutral-950 text-neutral-100 print:hidden">
        <div className="flex flex-col items-center gap-2 px-5 py-5">
          {loja.logoUrl && (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={loja.logoUrl} alt={loja.nomeFantasia} className="h-24 w-24 object-contain" />
          )}
          <div className="text-lg font-bold tracking-wide" style={{ color: loja.corPrimaria }}>{loja.nomeFantasia}</div>
        </div>
        <nav className="flex flex-col">
          {menu
            .filter((m) => pode(usuario.papel, m.permissao))
            .map((m) => (
              <Link key={m.href} href={m.href} className="border-l-4 border-transparent px-5 py-2 text-sm hover:border-[var(--cor-loja)] hover:bg-neutral-900">
                {m.rotulo}
              </Link>
            ))}
        </nav>
        <div className="mt-auto border-t border-neutral-800 px-5 py-4 text-xs text-slate-400">
          <div className="text-sm text-slate-100">{usuario.nome}</div>
          <div>{PAPEIS[usuario.papel as keyof typeof PAPEIS] ?? usuario.papel}</div>
          <form action={sair}>
            <button className="mt-2 text-slate-300 hover:text-white hover:underline">Sair</button>
          </form>
        </div>
      </aside>
      <main className="flex-1 p-6">{children}</main>
    </div>
  );
}
