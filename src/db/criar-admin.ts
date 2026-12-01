import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { usuarios } from "../models/schema.js";
import { hashSenha } from "../lib/senha.js";

if (process.env.NODE_ENV === "production" && !process.env.ADMIN_SENHA) {
  throw new Error("Defina ADMIN_SENHA em producao.");
}

const email = (process.env.ADMIN_EMAIL ?? "admin@exemplo.com").toLowerCase();
const senha = process.env.ADMIN_SENHA ?? "admin12345";

const existente = db.select({ id: usuarios.id }).from(usuarios).where(eq(usuarios.email, email)).get();

if (existente) {
  console.log("Administrador ja existe.");
} else {
  db.insert(usuarios)
    .values({
      nome: "Administrador",
      cpf: "00000000000", // não é um CPF válido de propósito: ninguém consegue se registrar com ele
      email,
      senhaHash: hashSenha(senha),
      papel: "ADMIN",
    })
    .run();
  console.log(`Administrador criado: ${email}`);
}
