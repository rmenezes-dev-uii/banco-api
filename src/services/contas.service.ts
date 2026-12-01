import { and, desc, eq, gte, lt } from "drizzle-orm";
import { db } from "../db/index.js";
import { contas, lancamentos, tiposContas, transacoes } from "../models/schema.js";
import { ErroNegocio } from "../lib/erros.js";

export function listarContas(usuarioId: number) {
  return db
    .select({
      id: contas.id,
      agencia: contas.agencia,
      numero: contas.numero,
      tipo: tiposContas.nome,
      status: contas.status,
      saldoCentavos: contas.saldoCentavos,
    })
    .from(contas)
    .innerJoin(tiposContas, eq(contas.tipoContaId, tiposContas.id))
    .where(eq(contas.usuarioId, usuarioId))
    .all();
}

/** Garante que a conta pertence ao usuário logado (senão responde 404, sem revelar que existe). */
export function obterContaDoUsuario(contaId: number, usuarioId: number) {
  const conta = db
    .select()
    .from(contas)
    .where(and(eq(contas.id, contaId), eq(contas.usuarioId, usuarioId)))
    .get();
  if (!conta) throw new ErroNegocio("CONTA_NAO_ENCONTRADA", "Conta não encontrada.");
  return conta;
}

export function buscarContaDestino(agencia: string, numero: string) {
  const conta = db
    .select()
    .from(contas)
    .where(and(eq(contas.agencia, agencia), eq(contas.numero, numero), eq(contas.ehContaInterna, false)))
    .get();
  if (!conta) throw new ErroNegocio("CONTA_NAO_ENCONTRADA", "Conta de destino não encontrada.");
  return conta;
}

export function saldoAtual(contaId: number): number {
  const conta = db.select({ saldo: contas.saldoCentavos }).from(contas).where(eq(contas.id, contaId)).get();
  return conta?.saldo ?? 0;
}

function proximoDia(data: string): string {
  const d = new Date(`${data}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) throw new ErroNegocio("DATA_INVALIDA", `Data inválida: ${data}`);
  d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}

export function extrato(
  contaId: number,
  filtros: { de?: string; ate?: string; pagina: number; limite: number },
) {
  const condicoes = [eq(lancamentos.contaId, contaId)];
  if (filtros.de) {
    proximoDia(filtros.de); // só para validar
    condicoes.push(gte(lancamentos.criadoEm, filtros.de));
  }
  if (filtros.ate) condicoes.push(lt(lancamentos.criadoEm, proximoDia(filtros.ate)));

  const itens = db
    .select({
      lancamentoId: lancamentos.id,
      data: lancamentos.criadoEm,
      natureza: lancamentos.natureza,
      valorCentavos: lancamentos.valorCentavos,
      transacaoId: transacoes.id,
      tipo: transacoes.tipo,
      descricao: transacoes.descricao,
    })
    .from(lancamentos)
    .innerJoin(transacoes, eq(lancamentos.transacaoId, transacoes.id))
    .where(and(...condicoes))
    .orderBy(desc(lancamentos.id))
    .limit(filtros.limite)
    .offset((filtros.pagina - 1) * filtros.limite)
    .all();

  return { itens, pagina: filtros.pagina, limite: filtros.limite };
}
