import { eq } from "drizzle-orm";
import { db } from "./index.js";
import { contas, tiposContas, usuarios } from "../models/schema.js";
import { hashSenha } from "../lib/senha.js";
import { depositar, transferir } from "../services/movimentacao.service.js";

const reais = (centavos: number) =>
  (centavos / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });

// Tipos de conta
const [corrente] = db
  .insert(tiposContas)
  .values([
    { nome: "CORRENTE", descricao: "Conta corrente" },
    { nome: "POUPANCA", descricao: "Conta poupança" },
  ])
  .returning()
  .all();

// Conta interna do banco (contrapartida de depósitos e saques)
db.insert(contas)
  .values({
    tipoContaId: corrente.id,
    agencia: "0001",
    numero: "000000-0",
    ehContaInterna: true,
  })
  .run();

// Clientes de demonstração
const [joao, maria] = db
  .insert(usuarios)
  .values([
    { nome: "João Silva", cpf: "11111111111", email: "joao@exemplo.com", senhaHash: hashSenha("senha123") },
    { nome: "Maria Souza", cpf: "22222222222", email: "maria@exemplo.com", senhaHash: hashSenha("senha123") },
  ])
  .returning()
  .all();

const [contaJoao, contaMaria] = db
  .insert(contas)
  .values([
    { usuarioId: joao.id, tipoContaId: corrente.id, agencia: "0001", numero: "000001-1" },
    { usuarioId: maria.id, tipoContaId: corrente.id, agencia: "0001", numero: "000002-2" },
  ])
  .returning()
  .all();

// Demonstração: depósito, transferência e proteção contra duplicidade
depositar(contaJoao.id, 100_000, "seed-deposito-joao");
const t1 = transferir(contaJoao.id, contaMaria.id, 50_000, "seed-transf-1", "João -> Maria");
const t2 = transferir(contaJoao.id, contaMaria.id, 50_000, "seed-transf-1"); // mesma chave

console.log("1ª transferência repetida?", t1.repetida); // false
console.log("2ª transferência repetida?", t2.repetida); // true (não duplicou)

// Conferência
const todas = db.select().from(contas).all();
for (const c of todas) {
  console.log(`${c.numero}  ${reais(c.saldoCentavos)}`);
}
const somaTotal = todas.reduce((acc, c) => acc + c.saldoCentavos, 0);
console.log("Soma de todos os saldos (deve ser 0):", somaTotal);

const check = db.select().from(contas).where(eq(contas.id, contaMaria.id)).get();
console.log("Saldo da Maria:", reais(check!.saldoCentavos)); // R$ 500,00
