type Pessoa = {
  nome?: string | null;
  cpfCnpj?: string | null;
  telefone?: string | null;
  email?: string | null;
  endereco?: string | null;
  observacao?: string | null;
};

export function CamposPessoa({ valores = {} }: { valores?: Pessoa }) {
  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <div className="sm:col-span-2">
        <label className="label">Nome *</label>
        <input name="nome" className="input" defaultValue={valores.nome ?? ""} required />
      </div>
      <div>
        <label className="label">CPF / CNPJ</label>
        <input name="cpfCnpj" className="input" defaultValue={valores.cpfCnpj ?? ""} />
      </div>
      <div>
        <label className="label">Telefone / WhatsApp</label>
        <input name="telefone" className="input" defaultValue={valores.telefone ?? ""} />
      </div>
      <div>
        <label className="label">E-mail</label>
        <input name="email" type="email" className="input" defaultValue={valores.email ?? ""} />
      </div>
      <div>
        <label className="label">Endereço</label>
        <input name="endereco" className="input" defaultValue={valores.endereco ?? ""} />
      </div>
      <div className="sm:col-span-2">
        <label className="label">Observação</label>
        <textarea name="observacao" className="input" rows={2} defaultValue={valores.observacao ?? ""} />
      </div>
    </div>
  );
}
