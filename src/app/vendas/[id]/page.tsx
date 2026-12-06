import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Aviso, Cabecalho, dataHora } from "@/components/ui";
import { prisma } from "@/lib/db";
import { formatarReais } from "@/lib/dinheiro";
import { FORMAS_PAGAMENTO, STATUS_FISCAL } from "@/lib/constantes";
import { cancelarVenda } from "@/lib/vendas";
import { mensagemDeErro, obrigatorio } from "@/lib/form";
import BotaoImprimir from "./imprimir";

export const dynamic = "force-dynamic";

async function cancelar(fd: FormData) {
  "use server";
  const id = Number(fd.get("id"));
  try {
    await cancelarVenda(id, obrigatorio(fd, "motivo", "Motivo do cancelamento"));
  } catch (e) {
    redirect(`/vendas/${id}?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/", "layout");
  redirect(`/vendas/${id}?ok=Venda+cancelada+e+estoque+devolvido`);
}

export default async function Venda({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ erro?: string; ok?: string; nova?: string }>;
}) {
  const { id } = await params;
  const sp = await searchParams;
  const venda = await prisma.venda.findUnique({
    where: { id: Number(id) },
    include: { cliente: true, itens: { include: { produto: true, seriais: true } } },
  });
  if (!venda) notFound();
  const cancelada = venda.status === "CANCELADA";

  return (
    <div className="max-w-3xl">
      <div className="print:hidden">
        <Cabecalho
          titulo={`Venda #${venda.id}${cancelada ? " (cancelada)" : ""}`}
          acoes={
            <>
              <BotaoImprimir />
              <Link href="/vendas/nova" className="btn">Nova venda</Link>
            </>
          }
        />
        <Aviso erro={sp.erro} ok={sp.ok ?? (sp.nova ? "Venda finalizada!" : undefined)} />
      </div>

      {/* Comprovante (não fiscal) */}
      <div className="card mb-6 print:border-0 print:shadow-none">
        <div className="mb-3 text-center">
          <div className="text-lg font-bold">RAPHONE</div>
          <div className="text-xs text-slate-500">Comprovante de venda · não é documento fiscal</div>
        </div>
        <div className="mb-3 grid grid-cols-2 gap-1 text-sm">
          <div>Venda: <b>#{venda.id}</b></div>
          <div className="text-right">{dataHora(venda.createdAt)}</div>
          <div>Cliente: {venda.cliente?.nome ?? "Consumidor final"}</div>
          <div className="text-right">{venda.cliente?.cpfCnpj ?? ""}</div>
        </div>
        <table className="tabela">
          <thead><tr><th>Produto</th><th>Qtd</th><th>Un.</th><th className="text-right">Total</th></tr></thead>
          <tbody>
            {venda.itens.map((i) => (
              <tr key={i.id}>
                <td>
                  {i.produto.nome}
                  {i.seriais.length > 0 && (
                    <div className="font-mono text-xs text-slate-500">IMEI: {i.seriais.map((s) => s.serial).join(", ")}</div>
                  )}
                </td>
                <td>{i.quantidade}</td>
                <td>{formatarReais(i.precoUnitario)}</td>
                <td className="text-right">{formatarReais(i.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 space-y-1 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatarReais(venda.subtotal)}</span></div>
          {venda.desconto > 0 && <div className="flex justify-between"><span>Desconto</span><span>- {formatarReais(venda.desconto)}</span></div>}
          <div className="flex justify-between text-lg font-semibold"><span>Total</span><span>{formatarReais(venda.total)}</span></div>
          <div className="flex justify-between">
            <span>Pagamento</span>
            <span>
              {FORMAS_PAGAMENTO[venda.formaPagamento as keyof typeof FORMAS_PAGAMENTO] ?? venda.formaPagamento}
              {venda.parcelas > 1 ? ` em ${venda.parcelas}x` : ""}
            </span>
          </div>
        </div>
        {venda.observacao && <div className="mt-3 whitespace-pre-line text-xs text-slate-500">{venda.observacao}</div>}
      </div>

      <div className="space-y-4 print:hidden">
        <div className="card text-sm">
          <b>Nota fiscal:</b> {STATUS_FISCAL[venda.statusFiscal as keyof typeof STATUS_FISCAL] ?? venda.statusFiscal}.{" "}
          A emissão de NFC-e / NF-e será ligada aqui depois que escolhermos o emissor.
        </div>
        {!cancelada && (
          <form action={cancelar} className="card flex flex-wrap items-end gap-3">
            <input type="hidden" name="id" value={venda.id} />
            <div className="flex-1">
              <label className="label">Motivo do cancelamento</label>
              <input name="motivo" className="input" required />
            </div>
            <button className="btn-perigo">Cancelar venda e devolver estoque</button>
          </form>
        )}
      </div>
    </div>
  );
}
