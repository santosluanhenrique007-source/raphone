/** Converte centavos (Int) em texto "R$ 1.234,56". */
export function formatarReais(centavos: number): string {
  return (centavos / 100).toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  });
}

/** Converte texto digitado ("1.234,56", "1234.56", "R$ 10") em centavos. Retorna null se inválido. */
export function paraCentavos(valor: string | number | null | undefined): number | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? Math.round(valor * 100) : null;
  let s = valor.replace(/R\$\s?/i, "").replace(/\s/g, "").trim();
  if (!s) return null;
  if (s.includes(",")) {
    // formato brasileiro: ponto é milhar, vírgula é decimal
    s = s.replace(/\./g, "").replace(",", ".");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

/** Centavos -> "1234,56" para preencher campos de formulário. */
export function centavosParaCampo(centavos: number): string {
  return (centavos / 100).toFixed(2).replace(".", ",");
}
