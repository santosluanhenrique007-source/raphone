import { randomBytes, scrypt as scryptCb, timingSafeEqual, createHash } from "node:crypto";
import { promisify } from "node:util";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { prisma } from "./db";
import { pode, type Permissao } from "./constantes";

const scrypt = promisify(scryptCb) as (senha: string, sal: Buffer, tam: number) => Promise<Buffer>;
const COOKIE = "raphone_sessao";
const DURACAO_MS = 12 * 60 * 60 * 1000; // 12 horas

export async function gerarHashSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  const hash = await scrypt(senha, sal, 64);
  return `scrypt:${sal.toString("hex")}:${hash.toString("hex")}`;
}

export async function conferirSenha(senha: string, guardado: string): Promise<boolean> {
  const [alg, salHex, hashHex] = guardado.split(":");
  if (alg !== "scrypt" || !salHex || !hashHex) return false;
  const esperado = Buffer.from(hashHex, "hex");
  const hash = await scrypt(senha, Buffer.from(salHex, "hex"), esperado.length);
  return timingSafeEqual(hash, esperado);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function criarSessao(usuarioId: number) {
  const token = randomBytes(32).toString("base64url");
  const expiraEm = new Date(Date.now() + DURACAO_MS);
  await prisma.sessao.create({ data: { id: hashToken(token), usuarioId, expiraEm } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Só exige HTTPS quando configurado (servidor na nuvem). Na rede local da loja o acesso é por http.
    secure: process.env.COOKIE_SEGURO === "true",
    path: "/",
    expires: expiraEm,
  });
}

export async function encerrarSessao() {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await prisma.sessao.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(COOKIE);
}

export type UsuarioLogado = { id: number; nome: string; login: string; papel: string };

export async function usuarioAtual(): Promise<UsuarioLogado | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  const sessao = await prisma.sessao.findUnique({
    where: { id: hashToken(token) },
    include: { usuario: true },
  });
  if (!sessao || sessao.expiraEm < new Date() || !sessao.usuario.ativo) return null;
  const { id, nome, login, papel } = sessao.usuario;
  return { id, nome, login, papel };
}

/**
 * Use no início de toda página e server action protegida.
 * Sem login: manda para /login. Sem permissão: manda para a tela inicial do usuário.
 */
export async function exigirUsuario(permissao?: Permissao): Promise<UsuarioLogado> {
  const u = await usuarioAtual();
  if (!u) redirect("/login");
  if (permissao && !pode(u.papel, permissao)) {
    redirect(`${telaInicial(u.papel)}?erro=${encodeURIComponent("Você não tem permissão para acessar essa área.")}`);
  }
  return u;
}

export function telaInicial(papel: string) {
  return pode(papel, "RELATORIOS") ? "/" : "/vendas/nova";
}
