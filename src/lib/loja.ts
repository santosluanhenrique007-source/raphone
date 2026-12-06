import { cache } from "react";
import { prisma } from "./db";

/** Configuração da loja (linha única). Cria com valores padrão na primeira vez. */
export const configuracaoLoja = cache(async () => {
  return (
    (await prisma.configuracaoLoja.findUnique({ where: { id: 1 } })) ??
    (await prisma.configuracaoLoja.create({ data: { id: 1 } }))
  );
});

/** Cor de texto legível (preto ou branco) sobre a cor principal da loja. */
export function corTextoSobre(hex: string): string {
  const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex);
  if (!m) return "#ffffff";
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255);
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.55 ? "#111111" : "#ffffff";
}
