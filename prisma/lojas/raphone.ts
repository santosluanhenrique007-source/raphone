// Personalização da loja RAPHONE. Rode uma vez em cada banco novo: npm run loja:raphone
// Para outra loja, copie raphone.json com outro nome, troque os dados e o logo em public/marcas/.
// O pacote de servidor local usa o mesmo JSON (npm run empacotar:windows -- --loja=raphone).
import { PrismaClient } from "@prisma/client";
import RAPHONE from "./raphone.json";

export { RAPHONE };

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
