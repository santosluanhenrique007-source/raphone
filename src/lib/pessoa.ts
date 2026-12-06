import { obrigatorio, texto } from "./form";
import { dadosEndereco } from "./endereco";

export function dadosPessoa(fd: FormData) {
  const doc = texto(fd, "cpfCnpj");
  return {
    nome: obrigatorio(fd, "nome", "Nome"),
    cpfCnpj: doc ? doc.replace(/\D/g, "") || null : null,
    inscricaoEstadual: texto(fd, "inscricaoEstadual"),
    telefone: texto(fd, "telefone"),
    email: texto(fd, "email"),
    observacao: texto(fd, "observacao"),
    ...dadosEndereco(fd),
  };
}
