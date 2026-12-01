import { describe, expect, it } from "vitest";
import { cpfValido } from "../src/lib/cpf.js";
import { hashSenha, verificarSenha } from "../src/lib/senha.js";
import { cpfValidoUnico } from "./helpers.js";

describe("cpfValido", () => {
  it("aceita CPFs válidos", () => {
    expect(cpfValido("52998224725")).toBe(true);
    expect(cpfValido(cpfValidoUnico())).toBe(true);
  });

  it("recusa dígito verificador errado, sequências repetidas e formato inválido", () => {
    expect(cpfValido("52998224726")).toBe(false);
    expect(cpfValido("11111111111")).toBe(false);
    expect(cpfValido("123")).toBe(false);
    expect(cpfValido("5299822472a")).toBe(false);
  });
});

describe("senha", () => {
  it("confere a senha correta e recusa a errada", () => {
    const hash = hashSenha("minha-senha-123");
    expect(verificarSenha("minha-senha-123", hash)).toBe(true);
    expect(verificarSenha("outra-senha", hash)).toBe(false);
  });

  it("o hash nunca contém a senha e muda a cada geração (salt)", () => {
    const a = hashSenha("minha-senha-123");
    const b = hashSenha("minha-senha-123");
    expect(a).not.toContain("minha-senha-123");
    expect(a).not.toBe(b);
  });
});
