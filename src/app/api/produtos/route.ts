import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";

/** Busca para o PDV: nome, SKU, código de barras ou IMEI. */
export async function GET(req: Request) {
  if (!(await usuarioAtual())) return NextResponse.json({ erro: "Não autenticado" }, { status: 401 });
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (!q) return NextResponse.json([]);
  const produtos = await prisma.produto.findMany({
    where: {
      ativo: true,
      OR: [
        { nome: { contains: q } },
        { sku: { contains: q } },
        { codigoBarras: q },
        { seriais: { some: { serial: q, status: "EM_ESTOQUE" } } },
      ],
    },
    take: 15,
    orderBy: { nome: "asc" },
    select: {
      id: true,
      nome: true,
      sku: true,
      precoVenda: true,
      estoqueAtual: true,
      controlaSerial: true,
      seriais: { where: { status: "EM_ESTOQUE" }, select: { serial: true }, take: 100 },
    },
  });
  return NextResponse.json(
    produtos.map((p) => ({
      ...p,
      seriais: p.seriais.map((s) => s.serial),
      serialBuscado: p.seriais.some((s) => s.serial === q) ? q : null,
    })),
  );
}
