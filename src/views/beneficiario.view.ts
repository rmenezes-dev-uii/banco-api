import type { Beneficiario } from "../models/tipos.js";

export const beneficiarioView = (
  b: Pick<Beneficiario, "id" | "nome" | "apelido" | "banco" | "agencia" | "numeroConta" | "criadoEm">,
) => ({
  id: b.id,
  nome: b.nome,
  apelido: b.apelido,
  banco: b.banco,
  agencia: b.agencia,
  numeroConta: b.numeroConta,
  criadoEm: b.criadoEm,
});
