import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { exigirUsuario } from "@/lib/auth";
import { Aviso, Cabecalho } from "@/components/ui";
import { CamposEndereco } from "@/components/campos-endereco";
import { prisma } from "@/lib/db";
import { configuracaoLoja } from "@/lib/loja";
import { MODELOS_FISCAIS, REGIMES_TRIBUTARIOS } from "@/lib/constantes";
import { mensagemDeErro, obrigatorio, texto } from "@/lib/form";
import { ErroNegocio } from "@/lib/erros";
import { dadosEndereco } from "@/lib/endereco";
import { configuracaoFocus } from "@/lib/fiscal/focus";

export const dynamic = "force-dynamic";

const TIPOS_LOGO = ["image/png", "image/jpeg", "image/webp"];

/** Lê o logo enviado (se houver) e guarda como data URL no banco. */
async function logoEnviado(fd: FormData): Promise<{ logoUrl?: string | null }> {
  if (fd.get("removerLogo") === "on") return { logoUrl: null };
  const arquivo = fd.get("logo");
  if (!(arquivo instanceof File) || arquivo.size === 0) return {};
  if (!TIPOS_LOGO.includes(arquivo.type)) throw new ErroNegocio("O logo deve ser PNG, JPG ou WEBP.");
  if (arquivo.size > 500 * 1024) throw new ErroNegocio("O logo deve ter no máximo 500 KB.");
  const base64 = Buffer.from(await arquivo.arrayBuffer()).toString("base64");
  return { logoUrl: `data:${arquivo.type};base64,${base64}` };
}

async function salvar(fd: FormData) {
  "use server";
  await exigirUsuario("CONFIGURACAO");
  try {
    const cnpj = texto(fd, "cnpj")?.replace(/\D/g, "") || null;
    const cor = texto(fd, "corPrimaria") ?? "#2563eb";
    const data = {
      nomeFantasia: obrigatorio(fd, "nomeFantasia", "Nome da loja"),
      razaoSocial: texto(fd, "razaoSocial"),
      cnpj,
      inscricaoEstadual: texto(fd, "inscricaoEstadual")?.replace(/\D/g, "") || null,
      inscricaoMunicipal: texto(fd, "inscricaoMunicipal"),
      telefone: texto(fd, "telefone"),
      email: texto(fd, "email"),
      corPrimaria: /^#[0-9a-f]{6}$/i.test(cor) ? cor : "#2563eb",
      mensagemComprovante: texto(fd, "mensagemComprovante"),
      regimeTributario: texto(fd, "regimeTributario") ?? "SIMPLES_NACIONAL",
      cfopPadrao: texto(fd, "cfopPadrao") ?? "5102",
      icmsSituacaoPadrao: texto(fd, "icmsSituacaoPadrao") ?? "102",
      pisSituacaoPadrao: texto(fd, "pisSituacaoPadrao") ?? "49",
      cofinsSituacaoPadrao: texto(fd, "cofinsSituacaoPadrao") ?? "49",
      modeloFiscalPadrao: texto(fd, "modeloFiscalPadrao") ?? "NFCE",
      ...dadosEndereco(fd),
      ...(await logoEnviado(fd)),
    };
    await prisma.configuracaoLoja.upsert({ where: { id: 1 }, create: { id: 1, ...data }, update: data });
  } catch (e) {
    redirect(`/configuracoes?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  revalidatePath("/", "layout");
  redirect("/configuracoes?ok=Configura%C3%A7%C3%B5es+salvas");
}

export default async function Configuracoes({ searchParams }: { searchParams: Promise<{ erro?: string; ok?: string }> }) {
  await exigirUsuario("CONFIGURACAO");
  const { erro, ok } = await searchParams;
  const c = await configuracaoLoja();
  const focus = configuracaoFocus();

  return (
    <div className="max-w-4xl">
      <Cabecalho titulo="Configurações da loja" />
      <Aviso erro={erro} ok={ok} />
      <form action={salvar} className="space-y-6">
        <section className="card space-y-4">
          <h2 className="font-semibold">Identidade</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label">Nome da loja (aparece no sistema e no comprovante) *</label>
              <input name="nomeFantasia" className="input" defaultValue={c.nomeFantasia} required />
            </div>
            <div>
              <label className="label">Cor principal</label>
              <input name="corPrimaria" type="color" className="input h-10 p-1" defaultValue={c.corPrimaria} />
            </div>
            <div className="flex items-center gap-4 sm:col-span-3">
              {c.logoUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={c.logoUrl} alt="Logo atual" className="h-20 w-20 rounded bg-neutral-900 object-contain" />
              )}
              <div className="flex-1">
                <label className="label">Logo (PNG, JPG ou WEBP, até 500 KB)</label>
                <input name="logo" type="file" accept="image/png,image/jpeg,image/webp" className="input" />
                {c.logoUrl && (
                  <label className="mt-1 flex items-center gap-1 text-xs"><input type="checkbox" name="removerLogo" /> remover logo</label>
                )}
              </div>
            </div>
            <div className="sm:col-span-3">
              <label className="label">Mensagem no rodapé do comprovante</label>
              <input name="mensagemComprovante" className="input" defaultValue={c.mensagemComprovante ?? ""} placeholder="Ex.: Trocas em até 7 dias com este comprovante." />
            </div>
          </div>
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Dados da empresa (emitente da nota fiscal)</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label">Razão social</label>
              <input name="razaoSocial" className="input" defaultValue={c.razaoSocial ?? ""} />
            </div>
            <div>
              <label className="label">CNPJ</label>
              <input name="cnpj" className="input" defaultValue={c.cnpj ?? ""} />
            </div>
            <div>
              <label className="label">Inscrição estadual</label>
              <input name="inscricaoEstadual" className="input" defaultValue={c.inscricaoEstadual ?? ""} />
            </div>
            <div>
              <label className="label">Inscrição municipal</label>
              <input name="inscricaoMunicipal" className="input" defaultValue={c.inscricaoMunicipal ?? ""} />
            </div>
            <div>
              <label className="label">Telefone</label>
              <input name="telefone" className="input" defaultValue={c.telefone ?? ""} />
            </div>
            <div className="sm:col-span-3">
              <label className="label">E-mail</label>
              <input name="email" type="email" className="input" defaultValue={c.email ?? ""} />
            </div>
          </div>
          <CamposEndereco valores={c} ufPadrao="SE" />
        </section>

        <section className="card space-y-4">
          <h2 className="font-semibold">Fiscal</h2>
          <p className="text-sm text-slate-600">
            Confirme estes valores com o contador da loja. Os padrões abaixo valem para cada produto que não tiver um valor próprio no cadastro.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="label">Regime tributário</label>
              <select name="regimeTributario" className="input" defaultValue={c.regimeTributario}>
                {Object.entries(REGIMES_TRIBUTARIOS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">Nota padrão no PDV</label>
              <select name="modeloFiscalPadrao" className="input" defaultValue={c.modeloFiscalPadrao}>
                {Object.entries(MODELOS_FISCAIS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
              </select>
            </div>
            <div>
              <label className="label">CFOP padrão</label>
              <input name="cfopPadrao" className="input" defaultValue={c.cfopPadrao} />
            </div>
            <div>
              <label className="label">CSOSN / CST do ICMS padrão</label>
              <input name="icmsSituacaoPadrao" className="input" defaultValue={c.icmsSituacaoPadrao} />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="label">CST PIS</label>
                <input name="pisSituacaoPadrao" className="input" defaultValue={c.pisSituacaoPadrao} />
              </div>
              <div>
                <label className="label">CST COFINS</label>
                <input name="cofinsSituacaoPadrao" className="input" defaultValue={c.cofinsSituacaoPadrao} />
              </div>
            </div>
          </div>
          <div className="rounded-md bg-slate-50 p-3 text-sm">
            <b>Emissor (Focus NFe):</b>{" "}
            {focus ? (
              <>conectado, ambiente <b>{focus.ambiente === "PRODUCAO" ? "PRODUÇÃO" : "HOMOLOGAÇÃO (teste, sem valor fiscal)"}</b>.</>
            ) : (
              <>não configurado. Defina <code>FOCUS_NFE_TOKEN</code> e <code>FOCUS_NFE_AMBIENTE</code> no servidor (veja o README).</>
            )}
          </div>
        </section>

        <button className="btn">Salvar configurações</button>
      </form>
    </div>
  );
}
