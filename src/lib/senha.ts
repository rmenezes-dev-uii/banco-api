import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

// scrypt nativo do Node (sem dependências). Em produção, argon2 também é ótima opção.
export function hashSenha(senha: string): string {
  const salt = randomBytes(16);
  const hash = scryptSync(senha, salt, 64);
  return `${salt.toString("hex")}:${hash.toString("hex")}`;
}

export function verificarSenha(senha: string, armazenado: string): boolean {
  const [saltHex, hashHex] = armazenado.split(":");
  const hash = scryptSync(senha, Buffer.from(saltHex, "hex"), 64);
  return timingSafeEqual(hash, Buffer.from(hashHex, "hex"));
}
