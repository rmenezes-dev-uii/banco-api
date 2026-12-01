import { formatarReais } from "../lib/dinheiro.js";
import type { Conta } from "../models/tipos.js";

export const contaView = (c: {
  id: number;
  agencia: string;
  numero: string;
  tipo: string;
  status: string;
  saldoCentavos: number;
}) => ({
  id: c.id,
  agencia: c.agencia,
  numero: c.numero,
  tipo: c.tipo,
  status: c.status,
  saldoCentavos: c.saldoCentavos,
});

export const saldoView = (c: Conta) => ({
  contaId: c.id,
  saldoCentavos: c.saldoCentavos,
  saldoFormatado: formatarReais(c.saldoCentavos),
});

type ItemExtrato = {
  lancamentoId: number;
  data: string;
  natureza: string;
  valorCentavos: number;
  transacaoId: number;
  tipo: string;
  descricao: string | null;
};

export const extratoView = (e: { itens: ItemExtrato[]; pagina: number; limite: number }) => ({
  itens: e.itens.map((i) => ({
    lancamentoId: i.lancamentoId,
    data: i.data,
    natureza: i.natureza,
    valorCentavos: i.valorCentavos,
    transacaoId: i.transacaoId,
    tipo: i.tipo,
    descricao: i.descricao,
  })),
  pagina: e.pagina,
  limite: e.limite,
});
