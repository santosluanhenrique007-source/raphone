import type { Metadata } from "next";
import "./globals.css";
import { configuracaoLoja, corTextoSobre } from "@/lib/loja";

// Nome, cor e logo vêm do banco: nada é gerado no build.
export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const loja = await configuracaoLoja();
  return {
    title: `${loja.nomeFantasia} · Gestão da loja`,
    description: "Estoque, vendas, clientes e faturamento",
    icons: loja.logoUrl && !loja.logoUrl.startsWith("data:") ? { icon: loja.logoUrl } : undefined,
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const loja = await configuracaoLoja();
  return (
    <html lang="pt-BR">
      <body className="bg-slate-100 text-slate-800" style={{ ["--cor-loja" as string]: loja.corPrimaria, ["--cor-loja-texto" as string]: corTextoSobre(loja.corPrimaria) }}>
        {children}
      </body>
    </html>
  );
}
