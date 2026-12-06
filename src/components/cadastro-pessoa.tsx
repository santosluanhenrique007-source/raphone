import { CamposEndereco } from "./campos-endereco";

type Pessoa = {
  nome?: string | null;
  cpfCnpj?: string | null;
  inscricaoEstadual?: string | null;
  telefone?: string | null;
  email?: string | null;
  observacao?: string | null;
  cep?: string | null;
  logradouro?: string | null;
  numero?: string | null;
  complemento?: string | null;
  bairro?: string | null;
  municipio?: string | null;
  uf?: string | null;
};

export function CamposPessoa({ valores = {} }: { valores?: Pessoa }) {
  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="label">Nome / razão social *</label>
          <input name="nome" className="input" defaultValue={valores.nome ?? ""} required />
        </div>
        <div>
          <label className="label">CPF / CNPJ</label>
          <input name="cpfCnpj" className="input" defaultValue={valores.cpfCnpj ?? ""} />
        </div>
        <div>
          <label className="label">Inscrição estadual (empresas)</label>
          <input name="inscricaoEstadual" className="input" defaultValue={valores.inscricaoEstadual ?? ""} />
        </div>
        <div>
          <label className="label">Telefone / WhatsApp</label>
          <input name="telefone" className="input" defaultValue={valores.telefone ?? ""} />
        </div>
        <div>
          <label className="label">E-mail</label>
          <input name="email" type="email" className="input" defaultValue={valores.email ?? ""} />
        </div>
      </div>
      <div>
        <div className="mb-2 text-sm font-semibold">Endereço <span className="font-normal text-slate-500">(obrigatório para emitir NF-e)</span></div>
        <CamposEndereco valores={valores} />
      </div>
      <div>
        <label className="label">Observação</label>
        <textarea name="observacao" className="input" rows={2} defaultValue={valores.observacao ?? ""} />
      </div>
    </div>
  );
}
