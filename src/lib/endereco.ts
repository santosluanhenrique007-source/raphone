import { texto } from "./form";

export function dadosEndereco(fd: FormData) {
  const cep = texto(fd, "cep");
  return {
    cep: cep ? cep.replace(/\D/g, "") || null : null,
    logradouro: texto(fd, "logradouro"),
    numero: texto(fd, "numero"),
    complemento: texto(fd, "complemento"),
    bairro: texto(fd, "bairro"),
    municipio: texto(fd, "municipio"),
    uf: texto(fd, "uf"),
  };
}
