import { describe, expect, it } from "vitest";
import { conferirSenha, gerarHashSenha } from "@/lib/auth";
import { pode } from "@/lib/constantes";

describe("senhas", () => {
  it("gera hash diferente a cada vez e confere corretamente", async () => {
    const a = await gerarHashSenha("senha-forte-123");
    const b = await gerarHashSenha("senha-forte-123");
    expect(a).not.toBe(b);
    expect(await conferirSenha("senha-forte-123", a)).toBe(true);
    expect(await conferirSenha("errada", a)).toBe(false);
    expect(await conferirSenha("x", "lixo")).toBe(false);
  });
});

describe("permissões", () => {
  it("vendedor vende mas não vê custos nem mexe no estoque", () => {
    expect(pode("VENDEDOR", "VENDER")).toBe(true);
    expect(pode("VENDEDOR", "EMITIR_NOTA")).toBe(true);
    expect(pode("VENDEDOR", "VER_CUSTOS")).toBe(false);
    expect(pode("VENDEDOR", "ESTOQUE")).toBe(false);
    expect(pode("VENDEDOR", "CANCELAR_VENDA")).toBe(false);
    expect(pode("GERENTE", "USUARIOS")).toBe(false);
    expect(pode("DONO", "CONFIGURACAO")).toBe(true);
  });
});
