import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import type { Venda } from "@prisma/client";
import { exigirUsuario } from "@/lib/auth";
import { MODELOS_FISCAIS, STATUS_FISCAL, pode } from "@/lib/constantes";
import { mensagemDeErro, obrigatorio } from "@/lib/form";
import { configuracaoFocus, type ModeloFiscal } from "@/lib/fiscal/focus";
import { atualizarStatusNota, cancelarNota, emitirNota } from "@/lib/fiscal/notas";

async function acaoFiscal(fd: FormData) {
  "use server";
  const acao = fd.get("acao");
  const usuario = await exigirUsuario(acao === "cancelar" ? "CANCELAR_VENDA" : "EMITIR_NOTA");
  void usuario;
  const id = Number(fd.get("id"));
  let ok = "";
  try {
    if (acao === "emitir") {
      const modelo = (fd.get("modelo") === "NFE" ? "NFE" : "NFCE") as ModeloFiscal;
      const v = await emitirNota(id, modelo);
      ok = v.statusFiscal === "EMITIDA" ? "Nota autorizada!" : v.statusFiscal === "PROCESSANDO" ? "Nota enviada, aguardando a SEFAZ." : "";
      if (v.statusFiscal === "ERRO") throw new Error(`Nota rejeitada: ${v.mensagemFiscal ?? ""}`);
    } else if (acao === "consultar") {
      const v = await atualizarStatusNota(id);
      ok = `Status: ${STATUS_FISCAL[v.statusFiscal as keyof typeof STATUS_FISCAL] ?? v.statusFiscal}`;
    } else if (acao === "cancelar") {
      await cancelarNota(id, obrigatorio(fd, "justificativa", "Justificativa"));
      ok = "Nota cancelada na SEFAZ. Agora você pode cancelar a venda, se quiser.";
    }
  } catch (e) {
    const msg = e instanceof Error && e.message.startsWith("Nota rejeitada") ? e.message : mensagemDeErro(e);
    revalidatePath(`/vendas/${id}`);
    redirect(`/vendas/${id}?erro=${encodeURIComponent(msg)}`);
  }
  revalidatePath(`/vendas/${id}`);
  redirect(`/vendas/${id}?ok=${encodeURIComponent(ok)}`);
}

export default function NotaFiscal({ venda, papel, modeloPadrao }: { venda: Venda; papel: string; modeloPadrao: string }) {
  const focus = configuracaoFocus();
  const status = venda.statusFiscal;
  const rotulo = STATUS_FISCAL[status as keyof typeof STATUS_FISCAL] ?? status;
  const podeEmitir = venda.status !== "CANCELADA" && (status === "NAO_EMITIDA" || status === "ERRO" || status === "CANCELADA");

  return (
    <section className="card space-y-3 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <b>Nota fiscal:</b> {rotulo}
          {venda.modeloFiscal && <> · {venda.modeloFiscal === "NFE" ? "NF-e" : "NFC-e"}</>}
          {venda.numeroNota && <> nº {venda.numeroNota}{venda.serieNota ? ` série ${venda.serieNota}` : ""}</>}
          {venda.ambienteFiscal === "HOMOLOGACAO" && <span className="ml-2 rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">homologação · sem valor fiscal</span>}
        </div>
        <div className="flex gap-3">
          {venda.urlDanfe && <a className="link" href={venda.urlDanfe} target="_blank" rel="noreferrer">Ver DANFE</a>}
          {venda.urlXml && <a className="link" href={venda.urlXml} target="_blank" rel="noreferrer">Baixar XML</a>}
        </div>
      </div>
      {venda.chaveNfe && <div className="font-mono text-xs break-all">Chave: {venda.chaveNfe}</div>}
      {venda.mensagemFiscal && (
        <div className={status === "ERRO" ? "rounded bg-red-50 p-2 text-red-700" : "text-slate-600"}>{venda.mensagemFiscal}</div>
      )}

      {!focus ? (
        <div className="text-slate-500">Emissor não configurado. O dono precisa configurar a Focus NFe (veja Configurações).</div>
      ) : (
        <div className="flex flex-wrap gap-3">
          {podeEmitir && pode(papel, "EMITIR_NOTA") && (
            <form action={acaoFiscal} className="flex gap-2">
              <input type="hidden" name="id" value={venda.id} />
              <input type="hidden" name="acao" value="emitir" />
              <select name="modelo" defaultValue={modeloPadrao} className="input py-1">
                {Object.entries(MODELOS_FISCAIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
              <button className="btn">Emitir nota</button>
            </form>
          )}
          {status === "PROCESSANDO" && (
            <form action={acaoFiscal}>
              <input type="hidden" name="id" value={venda.id} />
              <input type="hidden" name="acao" value="consultar" />
              <button className="btn-sec">Atualizar status</button>
            </form>
          )}
          {status === "EMITIDA" && pode(papel, "CANCELAR_VENDA") && (
            <form action={acaoFiscal} className="flex flex-1 flex-wrap items-end gap-2">
              <input type="hidden" name="id" value={venda.id} />
              <input type="hidden" name="acao" value="cancelar" />
              <div className="flex-1">
                <label className="label">Justificativa para cancelar a nota (mín. 15 caracteres)</label>
                <input name="justificativa" className="input" minLength={15} maxLength={255} required />
              </div>
              <button className="btn-perigo">Cancelar nota</button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
