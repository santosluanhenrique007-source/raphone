import Link from "next/link";

export function Cabecalho({ titulo, acoes }: { titulo: string; acoes?: React.ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-2xl font-semibold">{titulo}</h1>
      <div className="flex gap-2">{acoes}</div>
    </div>
  );
}

export function Indicador({ rotulo, valor, detalhe }: { rotulo: string; valor: string; detalhe?: string }) {
  return (
    <div className="card">
      <div className="text-xs font-medium uppercase text-slate-500">{rotulo}</div>
      <div className="mt-1 text-2xl font-semibold">{valor}</div>
      {detalhe && <div className="mt-1 text-xs text-slate-500">{detalhe}</div>}
    </div>
  );
}

export function Aviso({ erro, ok }: { erro?: string; ok?: string }) {
  if (erro) return <div className="mb-4 rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">{erro}</div>;
  if (ok) return <div className="mb-4 rounded-md bg-green-50 px-4 py-3 text-sm text-green-700">{ok}</div>;
  return null;
}

export function BotaoLink({ href, children, secundario }: { href: string; children: React.ReactNode; secundario?: boolean }) {
  return (
    <Link href={href} className={secundario ? "btn-sec" : "btn"}>
      {children}
    </Link>
  );
}

export function Vazio({ children }: { children: React.ReactNode }) {
  return <div className="py-10 text-center text-sm text-slate-500">{children}</div>;
}

export function dataHora(d: Date) {
  return d.toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" });
}
