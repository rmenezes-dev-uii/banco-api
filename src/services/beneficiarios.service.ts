import { and, asc, eq } from "drizzle-orm";
import { db } from "../db/index.js";
import { beneficiarios, usuarios } from "../models/schema.js";
import { ErroNegocio } from "../lib/erros.js";
import { buscarContaDestino } from "./contas.service.js";

export const BANCO_PROPRIO = "BANCO API";

export function listarBeneficiarios(usuarioId: number) {
  return db
    .select({
      id: beneficiarios.id,
      nome: beneficiarios.nome,
      apelido: beneficiarios.apelido,
      banco: beneficiarios.banco,
      agencia: beneficiarios.agencia,
      numeroConta: beneficiarios.numeroConta,
      criadoEm: beneficiarios.criadoEm,
    })
    .from(beneficiarios)
    .where(eq(beneficiarios.usuarioId, usuarioId))
    .orderBy(asc(beneficiarios.nome))
    .all();
}

export function criarBeneficiario(
  usuarioId: number,
  dados: { agencia: string; numeroConta: string; apelido?: string },
) {
  // A conta precisa existir; o nome do beneficiário vem do titular (não do que o cliente digitar)
  const conta = buscarContaDestino(dados.agencia, dados.numeroConta);
  if (conta.usuarioId === usuarioId) {
    throw new ErroNegocio("MESMA_CONTA", "Você não pode cadastrar a sua própria conta como beneficiário.");
  }
  const dono = conta.usuarioId
    ? db.select({ nome: usuarios.nome }).from(usuarios).where(eq(usuarios.id, conta.usuarioId)).get()
    : undefined;
  if (!dono) throw new ErroNegocio("CONTA_NAO_ENCONTRADA", "Conta de destino não encontrada.");

  const duplicado = db
    .select({ id: beneficiarios.id })
    .from(beneficiarios)
    .where(
      and(
        eq(beneficiarios.usuarioId, usuarioId),
        eq(beneficiarios.agencia, dados.agencia),
        eq(beneficiarios.numeroConta, dados.numeroConta),
      ),
    )
    .get();
  if (duplicado) throw new ErroNegocio("BENEFICIARIO_DUPLICADO", "Beneficiário já cadastrado.");

  return db
    .insert(beneficiarios)
    .values({
      usuarioId,
      nome: dono.nome,
      banco: BANCO_PROPRIO,
      agencia: dados.agencia,
      numeroConta: dados.numeroConta,
      apelido: dados.apelido,
    })
    .returning()
    .get();
}

export function obterBeneficiario(usuarioId: number, id: number) {
  const b = db
    .select()
    .from(beneficiarios)
    .where(and(eq(beneficiarios.id, id), eq(beneficiarios.usuarioId, usuarioId)))
    .get();
  if (!b) throw new ErroNegocio("BENEFICIARIO_NAO_ENCONTRADO", "Beneficiário não encontrado.");
  return b;
}

export function removerBeneficiario(usuarioId: number, id: number) {
  const r = db
    .delete(beneficiarios)
    .where(and(eq(beneficiarios.id, id), eq(beneficiarios.usuarioId, usuarioId)))
    .run();
  if (r.changes === 0) throw new ErroNegocio("BENEFICIARIO_NAO_ENCONTRADO", "Beneficiário não encontrado.");
}
