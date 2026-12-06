import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "RAPHONE · Gestão da loja",
  description: "Estoque, vendas, clientes e faturamento",
};

const menu = [
  { href: "/", rotulo: "Painel" },
  { href: "/vendas/nova", rotulo: "Nova venda (PDV)" },
  { href: "/vendas", rotulo: "Vendas" },
  { href: "/produtos", rotulo: "Produtos" },
  { href: "/estoque", rotulo: "Estoque" },
  { href: "/clientes", rotulo: "Clientes" },
  { href: "/fornecedores", rotulo: "Fornecedores" },
  { href: "/categorias", rotulo: "Categorias" },
  { href: "/relatorios", rotulo: "Relatórios" },
];

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="bg-slate-100 text-slate-800">
        <div className="flex min-h-screen">
          <aside className="w-56 shrink-0 bg-slate-900 text-slate-100 print:hidden">
            <div className="px-5 py-5 text-lg font-bold tracking-wide">RAPHONE</div>
            <nav className="flex flex-col">
              {menu.map((m) => (
                <Link key={m.href} href={m.href} className="px-5 py-2 text-sm hover:bg-slate-800">
                  {m.rotulo}
                </Link>
              ))}
            </nav>
          </aside>
          <main className="flex-1 p-6">{children}</main>
        </div>
      </body>
    </html>
  );
}
