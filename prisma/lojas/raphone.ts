// Personalização da loja RAPHONE. Rode uma vez em cada banco novo: npm run loja:raphone
// Para outra loja, copie este arquivo, troque os dados e o logo em public/marcas/.
import { PrismaClient } from "@prisma/client";

export const RAPHONE = {
  nomeFantasia: "RAPHONE",
  corPrimaria: "#ffd400",
  logoUrl: "/marcas/raphone.png",
  municipio: "Nossa Senhora de Lourdes",
  uf: "SE",
  regimeTributario: "SIMPLES_NACIONAL",
  modeloFiscalPadrao: "NFCE",
};

export async function aplicarLoja(prisma: PrismaClient) {
  await prisma.configuracaoLoja.upsert({
    where: { id: 1 },
    create: { id: 1, ...RAPHONE },
    update: { nomeFantasia: RAPHONE.nomeFantasia, corPrimaria: RAPHONE.corPrimaria, logoUrl: RAPHONE.logoUrl },
  });
}

if (process.argv[1]?.endsWith("raphone.ts")) {
  const prisma = new PrismaClient();
  aplicarLoja(prisma)
    .then(() => console.log("Configuração RAPHONE aplicada."))
    .finally(() => prisma.$disconnect());
}
