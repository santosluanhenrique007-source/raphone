import { ErroNegocio } from "./erros";
import { paraCentavos } from "./dinheiro";

export function texto(fd: FormData, campo: string): string | null {
  const v = fd.get(campo);
  if (typeof v !== "string") return null;
  const t = v.trim();
  return t === "" ? null : t;
}

export function obrigatorio(fd: FormData, campo: string, rotulo: string): string {
  const v = texto(fd, campo);
  if (!v) throw new ErroNegocio(`Preencha o campo "${rotulo}".`);
  return v;
}

export function inteiro(fd: FormData, campo: string, padrao = 0): number {
  const v = texto(fd, campo);
  if (v === null) return padrao;
  const n = Number(v);
  if (!Number.isInteger(n)) throw new ErroNegocio(`Valor inválido em "${campo}".`);
  return n;
}

export function idOpcional(fd: FormData, campo: string): number | null {
  const v = texto(fd, campo);
  return v ? Number(v) : null;
}

export function dinheiro(fd: FormData, campo: string, rotulo: string, padrao: number | null = 0): number | null {
  const v = texto(fd, campo);
  if (v === null) return padrao;
  const c = paraCentavos(v);
  if (c === null || c < 0) throw new ErroNegocio(`Valor inválido em "${rotulo}".`);
  return c;
}

/** Mensagem amigável para qualquer erro (inclui violação de campo único do Prisma). */
export function mensagemDeErro(e: unknown): string {
  if (e instanceof ErroNegocio) return e.message;
  if (typeof e === "object" && e && "code" in e && (e as { code: string }).code === "P2002") {
    return "Já existe um cadastro com esse valor (SKU, código de barras, CPF/CNPJ ou IMEI).";
  }
  console.error(e);
  return "Erro inesperado. Tente novamente.";
}
