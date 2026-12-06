import { obrigatorio, texto } from "./form";

export function dadosPessoa(fd: FormData) {
  const doc = texto(fd, "cpfCnpj");
  return {
    nome: obrigatorio(fd, "nome", "Nome"),
    cpfCnpj: doc ? doc.replace(/\D/g, "") || null : null,
    telefone: texto(fd, "telefone"),
    email: texto(fd, "email"),
    endereco: texto(fd, "endereco"),
    observacao: texto(fd, "observacao"),
  };
}
