type Endereco = {
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  uf?: string | null;
};

export const UFS = ["AC","AL","AP","AM","BA","CE","DF","ES","GO","MA","MT","MS","MG","PA","PB","PR","PE","PI","RJ","RN","RS","RO","RR","SC","SP","SE","TO"];

export function CamposEndereco({ valores = {}, ufPadrao = "" }: { valores?: Endereco; ufPadrao?: string }) {
  return (
    <div className="grid gap-4 sm:grid-cols-6">
      <div className="sm:col-span-2">
        <label className="label">CEP</label>
        <input name="cep" className="input" defaultValue={valores.cep ?? ""} inputMode="numeric" />
      </div>
      <div className="sm:col-span-3">
        <label className="label">Rua / logradouro</label>
        <input name="logradouro" className="input" defaultValue={valores.logradouro ?? ""} />
      </div>
      <div>
        <label className="label">Número</label>
        <input name="numero" className="input" defaultValue={valores.numero ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Complemento</label>
        <input name="complemento" className="input" defaultValue={valores.complemento ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Bairro</label>
        <input name="bairro" className="input" defaultValue={valores.bairro ?? ""} />
      </div>
      <div>
        <label className="label">Cidade</label>
        <input name="municipio" className="input" defaultValue={valores.municipio ?? ""} />
      </div>
      <div>
        <label className="label">UF</label>
        <select name="uf" className="input" defaultValue={valores.uf ?? ufPadrao}>
          <option value="">—</option>
          {UFS.map((u) => <option key={u}>{u}</option>)}
        </select>
      </div>
    </div>
  );
}
