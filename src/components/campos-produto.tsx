import type { Categoria, Produto } from "@prisma/client";
import { centavosParaCampo } from "@/lib/dinheiro";

export function CamposProduto({ categorias, produto }: { categorias: Categoria[]; produto?: Produto }) {
  const p = produto;
  return (
    <div className="space-y-6">
      <fieldset className="grid gap-4 sm:grid-cols-3">
        <div className="sm:col-span-2">
          <label className="label">Nome *</label>
          <input name="nome" className="input" defaultValue={p?.nome} required placeholder="Ex.: iPhone 15 128GB Preto" />
        </div>
        <div>
          <label className="label">Marca</label>
          <input name="marca" className="input" defaultValue={p?.marca ?? ""} />
        </div>
        <div>
          <label className="label">SKU / código interno *</label>
          <input name="sku" className="input" defaultValue={p?.sku} required />
        </div>
        <div>
          <label className="label">Código de barras (EAN)</label>
          <input name="codigoBarras" className="input" defaultValue={p?.codigoBarras ?? ""} />
        </div>
        <div>
          <label className="label">Categoria</label>
          <select name="categoriaId" className="input" defaultValue={p?.categoriaId ?? ""}>
            <option value="">—</option>
            {categorias.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="label">Tamanho / volume</label>
          <input name="tamanho" className="input" defaultValue={p?.tamanho ?? ""} placeholder="P, M, 42, 100ml…" />
        </div>
        <div>
          <label className="label">Cor</label>
          <input name="cor" className="input" defaultValue={p?.cor ?? ""} />
        </div>
        <div>
          <label className="label">Unidade</label>
          <input name="unidade" className="input" defaultValue={p?.unidade ?? "UN"} />
        </div>
        <div className="sm:col-span-3">
          <label className="label">Descrição</label>
          <textarea name="descricao" className="input" rows={2} defaultValue={p?.descricao ?? ""} />
        </div>
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-3">
        <legend className="mb-2 text-sm font-semibold">Preço e estoque</legend>
        <div>
          <label className="label">Preço de custo (R$)</label>
          <input name="precoCusto" className="input" inputMode="decimal" defaultValue={p ? centavosParaCampo(p.precoCusto) : ""} placeholder="0,00" />
        </div>
        <div>
          <label className="label">Preço de venda (R$) *</label>
          <input name="precoVenda" className="input" inputMode="decimal" defaultValue={p ? centavosParaCampo(p.precoVenda) : ""} placeholder="0,00" required />
        </div>
        <div>
          <label className="label">Estoque mínimo (alerta)</label>
          <input name="estoqueMinimo" type="number" min={0} className="input" defaultValue={p?.estoqueMinimo ?? 0} />
        </div>
        <label className="flex items-center gap-2 text-sm sm:col-span-3">
          <input type="checkbox" name="controlaSerial" defaultChecked={p?.controlaSerial} />
          Controlar IMEI / número de série por unidade (celulares, notebooks, eletrônicos)
        </label>
        {p && (
          <label className="flex items-center gap-2 text-sm sm:col-span-3">
            <input type="checkbox" name="ativo" defaultChecked={p.ativo} />
            Produto ativo (desmarque para esconder do PDV sem apagar o histórico)
          </label>
        )}
      </fieldset>

      <fieldset className="grid gap-4 sm:grid-cols-5">
        <legend className="mb-2 text-sm font-semibold">Dados fiscais (para nota fiscal)</legend>
        <div>
          <label className="label">NCM</label>
          <input name="ncm" className="input" defaultValue={p?.ncm ?? ""} placeholder="85171300" />
        </div>
        <div>
          <label className="label">CEST</label>
          <input name="cest" className="input" defaultValue={p?.cest ?? ""} />
        </div>
        <div>
          <label className="label">CFOP</label>
          <input name="cfop" className="input" defaultValue={p?.cfop ?? ""} placeholder="5102" />
        </div>
        <div>
          <label className="label">CSOSN / CST ICMS</label>
          <input name="icmsSituacao" className="input" defaultValue={p?.icmsSituacao ?? ""} placeholder="padrão da loja" />
        </div>
        <div>
          <label className="label">Origem</label>
          <select name="origem" className="input" defaultValue={p?.origem ?? "0"}>
            <option value="0">0 · Nacional</option>
            <option value="1">1 · Estrangeira (importação direta)</option>
            <option value="2">2 · Estrangeira (mercado interno)</option>
          </select>
        </div>
      </fieldset>
    </div>
  );
}
