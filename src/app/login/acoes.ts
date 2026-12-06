"use server";

import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { conferirSenha, criarSessao, encerrarSessao, gerarHashSenha, telaInicial } from "@/lib/auth";
import { mensagemDeErro, obrigatorio } from "@/lib/form";
import { ErroNegocio } from "@/lib/erros";

export async function entrar(fd: FormData) {
  let destino = "/";
  try {
    const login = obrigatorio(fd, "login", "Usuário").toLowerCase();
    const senha = obrigatorio(fd, "senha", "Senha");
    const u = await prisma.usuario.findUnique({ where: { login } });
    if (!u || !u.ativo || !(await conferirSenha(senha, u.senhaHash))) {
      throw new ErroNegocio("Usuário ou senha inválidos.");
    }
    await criarSessao(u.id);
    destino = telaInicial(u.papel);
  } catch (e) {
    redirect(`/login?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect(destino);
}

/** Só funciona enquanto não existe nenhum usuário: cria o dono da loja. */
export async function criarPrimeiroUsuario(fd: FormData) {
  try {
    if (await prisma.usuario.count()) throw new ErroNegocio("O sistema já tem usuários. Faça login.");
    const senha = obrigatorio(fd, "senha", "Senha");
    if (senha.length < 8) throw new ErroNegocio("A senha precisa ter pelo menos 8 caracteres.");
    const u = await prisma.usuario.create({
      data: {
        nome: obrigatorio(fd, "nome", "Nome"),
        login: obrigatorio(fd, "login", "Usuário").toLowerCase(),
        senhaHash: await gerarHashSenha(senha),
        papel: "DONO",
      },
    });
    await criarSessao(u.id);
  } catch (e) {
    redirect(`/login?erro=${encodeURIComponent(mensagemDeErro(e))}`);
  }
  redirect("/configuracoes?ok=" + encodeURIComponent("Bem-vindo! Preencha os dados da loja."));
}

export async function sair() {
  await encerrarSessao();
  redirect("/login");
}
