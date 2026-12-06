import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Gera .next/standalone: servidor enxuto usado no pacote de servidor local (npm run empacotar:windows)
  output: "standalone",
  // Sem otimização de imagem no servidor: evita depender do "sharp" (binário nativo) no pacote local.
  images: { unoptimized: true },
  serverExternalPackages: ["@prisma/client", ".prisma/client"],
  experimental: { serverActions: { bodySizeLimit: "1mb" } },
};

export default nextConfig;
