"use client";

import { useEffect, useMemo, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { formatarReais, paraCentavos } from "@/lib/dinheiro";
import { FORMAS_PAGAMENTO } from "@/lib/constantes";
import { finalizarVenda } from "./acoes";

type ProdutoBusca = {
  id: number;
  nome: string;
  sku: string;
  precoVenda: number;
  estoqueAtual: number;
  controlaSerial: boolean;
  seriais: string[];
  serialBuscado: string | null;
};

type Linha = {
  chave: string;
  produto: ProdutoBusca;
  quantidade: number;
  preco: number;
  serial?: string;
};

export default function Pdv({
  clientes,
  emissorAtivo,
  modeloPadrao,
}: {
  clientes: { id: number; nome: string; cpfCnpj: string | null }[];
  emissorAtivo: boolean;
  modeloPadrao: string;
}) {
  const router = useRouter();
  const [busca, setBusca] = useState("");
  const [resultados, setResultados] = useState<ProdutoBusca[]>([]);
  const [linhas, setLinhas] = useState<Linha[]>([]);
  const [clienteId, setClienteId] = useState("");
  const [desconto, setDesconto] = useState("");
  const [forma, setForma] = useState("DINHEIRO");
  const [parcelas, setParcelas] = useState(1);
  const [recebido, setRecebido] = useState("");
  const [observacao, setObservacao] = useState("");
  const [nota, setNota] = useState<"" | "NFCE" | "NFE">(emissorAtivo ? (modeloPadrao === "NFE" ? "NFE" : "NFCE") : "");
  const [erro, setErro] = useState<string | null>(null);
  const [pendente, startTransition] = useTransition();
  const campoBusca = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const q = busca.trim();
    if (!q) return setResultados([]);
    const t = setTimeout(async () => {
      const r = await fetch(`/api/produtos?q=${encodeURIComponent(q)}`);
      setResultados(await r.json());
    }, 200);
    return () => clearTimeout(t);
  }, [busca]);

  function adicionar(p: ProdutoBusca, serial?: string | null) {
    setErro(null);
    if (p.controlaSerial) {
      const s = serial ?? p.seriais.find((x) => !linhas.some((l) => l.serial === x));
      if (!s) return setErro(`Sem IMEI disponível para "${p.nome}".`);
      if (linhas.some((l) => l.serial === s)) return setErro(`IMEI ${s} já está no carrinho.`);
      setLinhas((ls) => [...ls, { chave: `${p.id}-${s}`, produto: p, quantidade: 1, preco: p.precoVenda, serial: s }]);
    } else {
      setLinhas((ls) => {
        const existente = ls.find((l) => l.produto.id === p.id);
        if (existente) return ls.map((l) => (l === existente ? { ...l, quantidade: l.quantidade + 1 } : l));
        return [...ls, { chave: `${p.id}`, produto: p, quantidade: 1, preco: p.precoVenda }];
      });
    }
    setBusca("");
    setResultados([]);
    campoBusca.current?.focus();
  }

  function aoTeclar(e: React.KeyboardEvent<HTMLInputElement>) {
    // Leitor de código de barras normalmente "digita" o código e aperta Enter.
    if (e.key === "Enter" && resultados.length >= 1) {
      e.preventDefault();
      const exato = resultados.find((r) => r.serialBuscado) ?? resultados[0];
      adicionar(exato, exato.serialBuscado);
    }
  }

  const subtotal = useMemo(() => linhas.reduce((s, l) => s + l.preco * l.quantidade, 0), [linhas]);
  const descontoCent = paraCentavos(desconto) ?? 0;
  const total = Math.max(0, subtotal - descontoCent);
  const recebidoCent = paraCentavos(recebido) ?? 0;

  function finalizar() {
    setErro(null);
    const porProduto = new Map<string, { produtoId: number; quantidade: number; precoUnitario: number; seriais: string[] }>();
    const itens: { produtoId: number; quantidade: number; precoUnitario: number }[] = [];
    for (const l of linhas) {
      if (l.serial) {
        // Agrupa unidades com IMEI do mesmo produto e preço
        const chave = `${l.produto.id}:${l.preco}`;
        const g = porProduto.get(chave) ?? { produtoId: l.produto.id, quantidade: 0, precoUnitario: l.preco, seriais: [] };
        g.quantidade++;
        g.seriais.push(l.serial);
        porProduto.set(chave, g);
      } else {
        itens.push({ produtoId: l.produto.id, quantidade: l.quantidade, precoUnitario: l.preco });
      }
    }
    startTransition(async () => {
      const r = await finalizarVenda({
        itens: [...itens, ...porProduto.values()],
        clienteId: clienteId ? Number(clienteId) : null,
        desconto: descontoCent,
        formaPagamento: forma,
        parcelas,
        observacao: observacao.trim() || null,
        nota: nota || null,
      });
      if (r.ok) router.push(`/vendas/${r.vendaId}?nova=1${r.avisoNota ? `&erro=${encodeURIComponent(r.avisoNota)}` : ""}`);
      else setErro(r.erro);
    });
  }

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-4 lg:col-span-2">
        <div className="card relative">
          <label className="label">Buscar produto (nome, SKU, código de barras ou IMEI) · Enter adiciona</label>
          <input
            ref={campoBusca}
            autoFocus
            className="input text-base"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            onKeyDown={aoTeclar}
            placeholder="Digite ou passe o leitor de código de barras"
          />
          {resultados.length > 0 && (
            <ul className="absolute left-4 right-4 z-10 mt-1 max-h-80 overflow-auto rounded-md border border-slate-200 bg-white shadow-lg">
              {resultados.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => adicionar(p, p.serialBuscado)}
                    className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-blue-50"
                  >
                    <span>
                      {p.nome} <span className="text-xs text-slate-500">{p.sku}{p.serialBuscado ? ` · IMEI ${p.serialBuscado}` : ""}</span>
                    </span>
                    <span className={p.estoqueAtual > 0 ? "" : "text-red-600"}>
                      {formatarReais(p.precoVenda)} · {p.estoqueAtual} un.
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card p-0">
          {linhas.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">Carrinho vazio.</div>
          ) : (
            <table className="tabela">
              <thead><tr><th>Produto</th><th className="w-24">Qtd</th><th className="w-32">Preço un.</th><th>Total</th><th /></tr></thead>
              <tbody>
                {linhas.map((l) => (
                  <tr key={l.chave}>
                    <td>
                      {l.produto.nome}
                      {l.produto.controlaSerial && (
                        <select
                          className="input mt-1 font-mono text-xs"
                          value={l.serial}
                          onChange={(e) =>
                            setLinhas((ls) => ls.map((x) => (x === l ? { ...x, serial: e.target.value, chave: `${l.produto.id}-${e.target.value}` } : x)))
                          }
                        >
                          {l.produto.seriais
                            .filter((s) => s === l.serial || !linhas.some((x) => x.serial === s))
                            .map((s) => <option key={s} value={s}>IMEI {s}</option>)}
                        </select>
                      )}
                    </td>
                    <td>
                      <input
                        type="number"
                        min={1}
                        disabled={l.produto.controlaSerial}
                        className="input"
                        value={l.quantidade}
                        onChange={(e) => {
                          const q = Math.max(1, Number(e.target.value) || 1);
                          setLinhas((ls) => ls.map((x) => (x === l ? { ...x, quantidade: q } : x)));
                        }}
                      />
                    </td>
                    <td>
                      <input
                        className="input"
                        inputMode="decimal"
                        defaultValue={(l.preco / 100).toFixed(2).replace(".", ",")}
                        onBlur={(e) => {
                          const c = paraCentavos(e.target.value);
                          if (c !== null && c >= 0) setLinhas((ls) => ls.map((x) => (x === l ? { ...x, preco: c } : x)));
                        }}
                      />
                    </td>
                    <td>{formatarReais(l.preco * l.quantidade)}</td>
                    <td>
                      <button type="button" className="text-red-600 hover:underline" onClick={() => setLinhas((ls) => ls.filter((x) => x !== l))}>
                        remover
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      <div className="card h-fit space-y-4">
        <div>
          <label className="label">Cliente</label>
          <select className="input" value={clienteId} onChange={(e) => setClienteId(e.target.value)}>
            <option value="">Consumidor final</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}{c.cpfCnpj ? ` · ${c.cpfCnpj}` : ""}</option>)}
          </select>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="label">Pagamento</label>
            <select className="input" value={forma} onChange={(e) => setForma(e.target.value)}>
              {Object.entries(FORMAS_PAGAMENTO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
            </select>
          </div>
          <div>
            <label className="label">Parcelas</label>
            <input type="number" min={1} max={24} className="input" value={parcelas} disabled={forma !== "CARTAO_CREDITO" && forma !== "CREDIARIO"} onChange={(e) => setParcelas(Math.max(1, Number(e.target.value) || 1))} />
          </div>
        </div>
        <div>
          <label className="label">Desconto (R$)</label>
          <input className="input" inputMode="decimal" value={desconto} onChange={(e) => setDesconto(e.target.value)} placeholder="0,00" />
        </div>
        {forma === "DINHEIRO" && (
          <div>
            <label className="label">Valor recebido (R$)</label>
            <input className="input" inputMode="decimal" value={recebido} onChange={(e) => setRecebido(e.target.value)} />
            {recebidoCent > 0 && <div className="mt-1 text-sm">Troco: <b>{formatarReais(Math.max(0, recebidoCent - total))}</b></div>}
          </div>
        )}
        <div>
          <label className="label">Observação</label>
          <input className="input" value={observacao} onChange={(e) => setObservacao(e.target.value)} />
        </div>
        {emissorAtivo && (
          <div>
            <label className="label">Nota fiscal</label>
            <select className="input" value={nota} onChange={(e) => setNota(e.target.value as "" | "NFCE" | "NFE")}>
              <option value="NFCE">Emitir NFC-e (cupom)</option>
              <option value="NFE">Emitir NF-e (modelo 55)</option>
              <option value="">Não emitir agora</option>
            </select>
          </div>
        )}
        <div className="space-y-1 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between"><span>Subtotal</span><span>{formatarReais(subtotal)}</span></div>
          <div className="flex justify-between"><span>Desconto</span><span>- {formatarReais(descontoCent)}</span></div>
          <div className="flex justify-between text-xl font-semibold"><span>Total</span><span>{formatarReais(total)}</span></div>
        </div>
        {erro && <div className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-700">{erro}</div>}
        <button type="button" className="btn w-full py-3 text-base" disabled={!linhas.length || pendente} onClick={finalizar}>
          {pendente ? "Finalizando…" : "Finalizar venda"}
        </button>
      </div>
    </div>
  );
}
