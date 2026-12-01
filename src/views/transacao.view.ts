import type { Lancamento, Transacao } from "../models/tipos.js";

type Resultado = { transacao: Transacao; repetida: boolean };

/** Resposta de depósito, saque e transferência. */
export const operacaoView = (r: Resultado, saldoCentavos: number) => ({
  transacaoId: r.transacao.id,
  tipo: r.transacao.tipo,
  status: r.transacao.status,
  criadoEm: r.transacao.criadoEm,
  repetida: r.repetida, // true = requisição duplicada, nada foi executado de novo
  saldoCentavos,
});

export const estornoView = (r: Resultado) => ({
  transacaoId: r.transacao.id,
  tipo: r.transacao.tipo,
  transacaoOriginalId: r.transacao.transacaoOrigemId,
  status: r.transacao.status,
  criadoEm: r.transacao.criadoEm,
  repetida: r.repetida,
});

/** Detalhe para administradores. Não expõe a chave de idempotência. */
export const transacaoDetalheView = (d: { transacao: Transacao; lancamentos: Lancamento[] }) => ({
  transacao: {
    id: d.transacao.id,
    tipo: d.transacao.tipo,
    status: d.transacao.status,
    descricao: d.transacao.descricao,
    transacaoOrigemId: d.transacao.transacaoOrigemId,
    criadoEm: d.transacao.criadoEm,
  },
  lancamentos: d.lancamentos.map((l) => ({
    id: l.id,
    contaId: l.contaId,
    natureza: l.natureza,
    valorCentavos: l.valorCentavos,
    criadoEm: l.criadoEm,
  })),
});
