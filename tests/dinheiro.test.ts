import { describe, expect, it } from "vitest";
import { paraCentavos, formatarReais, centavosParaCampo } from "@/lib/dinheiro";

describe("dinheiro", () => {
  it("converte formatos brasileiros e americanos", () => {
    expect(paraCentavos("1.234,56")).toBe(123456);
    expect(paraCentavos("R$ 10")).toBe(1000);
    expect(paraCentavos("99,9")).toBe(9990);
    expect(paraCentavos("1234.5")).toBe(123450);
    expect(paraCentavos("abc")).toBeNull();
    expect(paraCentavos("")).toBeNull();
  });
  it("formata", () => {
    expect(formatarReais(123456).replace(/\s/g, " ")).toBe("R$ 1.234,56");
    expect(centavosParaCampo(9990)).toBe("99,90");
  });
});
