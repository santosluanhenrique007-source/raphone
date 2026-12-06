import { prisma } from "@/lib/db";

export async function SelectProduto({ selecionado }: { selecionado?: number }) {
  const produtos = await prisma.produto.findMany({
    where: { ativo: true },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true, sku: true, estoqueAtual: true, controlaSerial: true },
  });
  return (
    <select name="produtoId" className="input" defaultValue={selecionado ?? ""} required>
      <option value="" disabled>Selecione o produto…</option>
      {produtos.map((p) => (
        <option key={p.id} value={p.id}>
          {p.nome} ({p.sku}) · estoque {p.estoqueAtual}{p.controlaSerial ? " · IMEI" : ""}
        </option>
      ))}
    </select>
  );
}
