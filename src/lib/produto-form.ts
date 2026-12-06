import { dinheiro, idOpcional, inteiro, obrigatorio, texto } from "./form";

export function dadosProduto(fd: FormData) {
  return {
    nome: obrigatorio(fd, "nome", "Nome"),
    sku: obrigatorio(fd, "sku", "SKU"),
    codigoBarras: texto(fd, "codigoBarras"),
    marca: texto(fd, "marca"),
    descricao: texto(fd, "descricao"),
    categoriaId: idOpcional(fd, "categoriaId"),
    tamanho: texto(fd, "tamanho"),
    cor: texto(fd, "cor"),
    unidade: texto(fd, "unidade") ?? "UN",
    precoCusto: dinheiro(fd, "precoCusto", "Preço de custo") ?? 0,
    precoVenda: dinheiro(fd, "precoVenda", "Preço de venda") ?? 0,
    estoqueMinimo: Math.max(0, inteiro(fd, "estoqueMinimo")),
    controlaSerial: fd.get("controlaSerial") === "on",
    ncm: texto(fd, "ncm"),
    cest: texto(fd, "cest"),
    cfop: texto(fd, "cfop"),
    origem: texto(fd, "origem") ?? "0",
    icmsSituacao: texto(fd, "icmsSituacao"),
  };
}
