/**
 * Integração com a Focus NFe (https://focusnfe.com.br) para emitir NFC-e e NF-e.
 *
 * Configuração por variável de ambiente (cada loja tem a sua):
 *   FOCUS_NFE_TOKEN     token da empresa no painel da Focus
 *   FOCUS_NFE_AMBIENTE  HOMOLOGACAO (teste, sem valor fiscal) ou PRODUCAO
 *
 * Certificado digital A1, CSC da NFC-e, série e regime tributário (CRT) da empresa
 * são cadastrados no painel da Focus,
 * não aqui. A Focus conversa com a SEFAZ; o sistema só envia os dados da venda.
 */
import type { Cliente, ConfiguracaoLoja, Produto, Venda, VendaItem } from "@prisma/client";
import { ErroNegocio } from "../erros";

export type AmbienteFiscal = "HOMOLOGACAO" | "PRODUCAO";
export type ModeloFiscal = "NFCE" | "NFE";

export function configuracaoFocus(): { token: string; ambiente: AmbienteFiscal; urlBase: string } | null {
  const token = process.env.FOCUS_NFE_TOKEN?.trim();
  if (!token) return null;
  const ambiente: AmbienteFiscal = process.env.FOCUS_NFE_AMBIENTE === "PRODUCAO" ? "PRODUCAO" : "HOMOLOGACAO";
  const urlBase = ambiente === "PRODUCAO" ? "https://api.focusnfe.com.br" : "https://homologacao.focusnfe.com.br";
  return { token, ambiente, urlBase };
}

const TEXTO_HOMOLOGACAO = "NOTA FISCAL EMITIDA EM AMBIENTE DE HOMOLOGACAO - SEM VALOR FISCAL";

/** Códigos de forma de pagamento da SEFAZ (tPag). */
export const CODIGO_PAGAMENTO: Record<string, string> = {
  DINHEIRO: "01",
  CARTAO_CREDITO: "03",
  CARTAO_DEBITO: "04",
  CREDIARIO: "05", // crédito loja
  PIX: "17",
  OUTRO: "99",
};

const reais = (centavos: number) => (centavos / 100).toFixed(2);
const soDigitos = (s: string | null | undefined) => (s ?? "").replace(/\D/g, "");

/** Data/hora no fuso de Sergipe (UTC-3, sem horário de verão), no formato ISO com offset. */
export function dataEmissao(d = new Date()): string {
  const local = new Date(d.getTime() - 3 * 60 * 60 * 1000);
  return local.toISOString().slice(0, 19) + "-03:00";
}

/**
 * Divide o desconto da venda entre os itens, proporcional ao valor de cada um.
 * A SEFAZ exige que a soma dos descontos dos itens seja igual ao desconto total.
 */
export function ratearDesconto(totaisItens: number[], desconto: number): number[] {
  const soma = totaisItens.reduce((a, b) => a + b, 0);
  if (!desconto || !soma) return totaisItens.map(() => 0);
  const partes = totaisItens.map((t) => Math.floor((t * desconto) / soma));
  let resto = desconto - partes.reduce((a, b) => a + b, 0);
  // distribui os centavos que sobraram nos maiores itens
  const ordem = totaisItens.map((t, i) => [t, i] as const).sort((a, b) => b[0] - a[0]);
  for (let k = 0; resto > 0; k = (k + 1) % ordem.length, resto--) partes[ordem[k][1]]++;
  return partes;
}

type VendaCompleta = Venda & {
  cliente: Cliente | null;
  itens: (VendaItem & { produto: Produto; seriais?: { serial: string }[] })[];
};

/** Monta o JSON da nota no formato da API da Focus NFe. Função pura (testável). */
export function montarNota(
  venda: VendaCompleta,
  loja: ConfiguracaoLoja,
  modelo: ModeloFiscal,
  ambiente: AmbienteFiscal,
  agora = new Date(),
): Record<string, unknown> {
  const cnpj = soDigitos(loja.cnpj);
  if (cnpj.length !== 14) throw new ErroNegocio("Preencha o CNPJ da loja em Configurações antes de emitir nota.");
  if (!venda.itens.length) throw new ErroNegocio("Venda sem itens.");

  const homologacao = ambiente === "HOMOLOGACAO";
  const simples = loja.regimeTributario !== "REGIME_NORMAL";
  const descontos = ratearDesconto(venda.itens.map((i) => i.total), venda.desconto);

  const items = venda.itens.map((item, idx) => {
    const p = item.produto;
    const ncm = soDigitos(p.ncm);
    if (ncm.length !== 8) throw new ErroNegocio(`Produto "${p.nome}" está sem NCM válido (8 dígitos). Corrija no cadastro.`);
    const cfopBase = p.cfop || loja.cfopPadrao;
    // Venda para outro estado (NF-e): CFOP 5xxx vira 6xxx
    const interestadual =
      modelo === "NFE" && venda.cliente?.uf && loja.uf && venda.cliente.uf !== loja.uf;
    const cfop = interestadual && cfopBase.startsWith("5") ? "6" + cfopBase.slice(1) : cfopBase;
    const seriais = item.seriais?.map((s) => s.serial) ?? [];
    let descricao = p.nome + (seriais.length ? ` IMEI/SN: ${seriais.join(", ")}` : "");
    if (homologacao && modelo === "NFCE" && idx === 0) descricao = TEXTO_HOMOLOGACAO;

    const linha: Record<string, unknown> = {
      numero_item: idx + 1,
      codigo_produto: p.sku,
      descricao: descricao.slice(0, 120),
      codigo_ncm: ncm,
      cfop,
      unidade_comercial: p.unidade || "UN",
      quantidade_comercial: item.quantidade,
      valor_unitario_comercial: reais(item.precoUnitario),
      unidade_tributavel: p.unidade || "UN",
      quantidade_tributavel: item.quantidade,
      valor_unitario_tributavel: reais(item.precoUnitario),
      valor_bruto: reais(item.total),
      icms_origem: p.origem ?? "0",
      icms_situacao_tributaria: p.icmsSituacao || loja.icmsSituacaoPadrao,
      pis_situacao_tributaria: loja.pisSituacaoPadrao,
      cofins_situacao_tributaria: loja.cofinsSituacaoPadrao,
    };
    if (p.codigoBarras) {
      linha.codigo_barras_comercial = p.codigoBarras;
      linha.codigo_barras_tributavel = p.codigoBarras;
    }
    if (p.cest) linha.cest = soDigitos(p.cest);
    if (descontos[idx]) linha.valor_desconto = reais(descontos[idx]);
    return linha;
  });

  const nota: Record<string, unknown> = {
    natureza_operacao: "Venda de mercadoria",
    data_emissao: dataEmissao(agora),
    tipo_documento: 1,
    finalidade_emissao: 1,
    cnpj_emitente: cnpj,
    presenca_comprador: 1,
    consumidor_final: 1,
    modalidade_frete: 9,
    valor_produtos: reais(venda.subtotal),
    valor_desconto: reais(venda.desconto),
    valor_total: reais(venda.total),
    items,
    formas_pagamento: [
      {
        forma_pagamento: CODIGO_PAGAMENTO[venda.formaPagamento] ?? "99",
        valor_pagamento: reais(venda.total),
      },
    ],
  };
  if (simples) {
    nota.informacoes_adicionais_contribuinte =
      "Documento emitido por ME ou EPP optante pelo Simples Nacional. Nao gera direito a credito fiscal de IPI.";
  }

  const c = venda.cliente;
  const doc = soDigitos(c?.cpfCnpj);
  if (modelo === "NFCE") {
    // NFC-e: identificar o consumidor é opcional (obrigatório acima de R$ 10 mil em vários estados)
    if (doc.length === 11) nota.cpf_destinatario = doc;
    if (doc.length === 14) nota.cnpj_destinatario = doc;
    if (c && doc) nota.nome_destinatario = homologacao ? TEXTO_HOMOLOGACAO : c.nome;
  } else {
    // NF-e: destinatário completo é obrigatório
    if (!c) throw new ErroNegocio("Para NF-e, selecione um cliente com CPF/CNPJ e endereço.");
    if (doc.length !== 11 && doc.length !== 14) throw new ErroNegocio(`Cliente "${c.nome}" sem CPF/CNPJ válido.`);
    const faltando = (["logradouro", "numero", "bairro", "municipio", "uf", "cep"] as const).filter((k) => !c[k]);
    if (faltando.length) throw new ErroNegocio(`Complete o endereço do cliente para NF-e: ${faltando.join(", ")}.`);
    nota[doc.length === 11 ? "cpf_destinatario" : "cnpj_destinatario"] = doc;
    nota.nome_destinatario = homologacao ? TEXTO_HOMOLOGACAO : c.nome;
    nota.logradouro_destinatario = c.logradouro;
    nota.numero_destinatario = c.numero;
    if (c.complemento) nota.complemento_destinatario = c.complemento;
    nota.bairro_destinatario = c.bairro;
    nota.municipio_destinatario = c.municipio;
    nota.uf_destinatario = c.uf;
    nota.cep_destinatario = soDigitos(c.cep);
    nota.pais_destinatario = "Brasil";
    if (c.telefone) nota.telefone_destinatario = soDigitos(c.telefone);
    if (c.email) nota.email_destinatario = c.email;
    const ie = soDigitos(c.inscricaoEstadual);
    if (ie) {
      nota.inscricao_estadual_destinatario = ie;
      nota.indicador_inscricao_estadual_destinatario = 1;
      nota.consumidor_final = 0;
    } else {
      nota.indicador_inscricao_estadual_destinatario = 9;
    }
    nota.local_destino = c.uf && loja.uf && c.uf !== loja.uf ? 2 : 1;
  }
  return nota;
}

/** Resposta da Focus normalizada para o que guardamos na venda. */
export type RespostaFocus = {
  statusFiscal: "PROCESSANDO" | "EMITIDA" | "ERRO" | "CANCELADA";
  mensagem: string | null;
  chave?: string | null;
  numero?: string | null;
  serie?: string | null;
  urlDanfe?: string | null;
  urlXml?: string | null;
};

export function interpretarResposta(urlBase: string, corpo: Record<string, unknown>): RespostaFocus {
  const s = String(corpo.status ?? corpo.codigo ?? "");
  const abs = (u: unknown) => (typeof u === "string" && u ? (u.startsWith("http") ? u : urlBase + u) : null);
  const mensagem =
    [corpo.mensagem_sefaz, corpo.mensagem].filter((x) => typeof x === "string" && x).join(" · ") ||
    (Array.isArray(corpo.erros) ? corpo.erros.map((e: { mensagem?: string }) => e.mensagem).join("; ") : null);
  const base = {
    mensagem: mensagem || null,
    chave: (corpo.chave_nfe as string) ?? null,
    numero: corpo.numero != null ? String(corpo.numero) : null,
    serie: corpo.serie != null ? String(corpo.serie) : null,
    urlDanfe: abs(corpo.caminho_danfe),
    urlXml: abs(corpo.caminho_xml_nota_fiscal),
  };
  if (s === "autorizado") return { statusFiscal: "EMITIDA", ...base };
  if (s === "cancelado") return { statusFiscal: "CANCELADA", ...base };
  if (s === "processando_autorizacao") return { statusFiscal: "PROCESSANDO", ...base };
  return { statusFiscal: "ERRO", ...base, mensagem: base.mensagem ?? `Resposta inesperada do emissor (${s || "sem status"}).` };
}

async function chamar(
  metodo: "GET" | "POST" | "DELETE",
  caminho: string,
  corpo?: unknown,
): Promise<{ urlBase: string; http: number; json: Record<string, unknown> }> {
  const cfg = configuracaoFocus();
  if (!cfg) throw new ErroNegocio("Emissor de nota não configurado (FOCUS_NFE_TOKEN).");
  const resp = await fetch(cfg.urlBase + caminho, {
    method: metodo,
    headers: {
      Authorization: "Basic " + Buffer.from(cfg.token + ":").toString("base64"),
      "Content-Type": "application/json",
    },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(60_000),
  });
  const texto = await resp.text();
  let json: Record<string, unknown> = {};
  try {
    json = texto ? JSON.parse(texto) : {};
  } catch {
    json = { codigo: "erro_http", mensagem: `HTTP ${resp.status}: ${texto.slice(0, 200)}` };
  }
  if (resp.status === 401 || resp.status === 403) {
    json = { codigo: "erro_autenticacao", mensagem: "Token da Focus NFe inválido ou sem permissão." };
  }
  return { urlBase: cfg.urlBase, http: resp.status, json };
}

const rota = (modelo: ModeloFiscal) => (modelo === "NFCE" ? "nfce" : "nfe");

export async function enviarNota(modelo: ModeloFiscal, ref: string, nota: Record<string, unknown>) {
  const sufixo = modelo === "NFCE" ? "&completa=1" : "";
  const r = await chamar("POST", `/v2/${rota(modelo)}?ref=${encodeURIComponent(ref)}${sufixo}`, nota);
  return interpretarResposta(r.urlBase, r.json);
}

export async function consultarNota(modelo: ModeloFiscal, ref: string) {
  const r = await chamar("GET", `/v2/${rota(modelo)}/${encodeURIComponent(ref)}`);
  return interpretarResposta(r.urlBase, r.json);
}

export async function cancelarNotaNoEmissor(modelo: ModeloFiscal, ref: string, justificativa: string) {
  if (justificativa.length < 15 || justificativa.length > 255) {
    throw new ErroNegocio("A justificativa do cancelamento deve ter entre 15 e 255 caracteres.");
  }
  const r = await chamar("DELETE", `/v2/${rota(modelo)}/${encodeURIComponent(ref)}`, { justificativa });
  const res = interpretarResposta(r.urlBase, r.json);
  return res;
}
