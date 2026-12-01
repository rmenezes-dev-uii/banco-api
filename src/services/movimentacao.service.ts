import { and, eq } from "drizzle-orm";
import { db, type Tx } from "../db/index.js";
import { contas, lancamentos, transacoes } from "../models/schema.js";
import { ErroNegocio } from "../lib/erros.js";

type Perna = {
  contaId: number;
  natureza: "DEBITO" | "CREDITO";
  valorCentavos: number;
};

type TipoTransacao = "DEPOSITO" | "SAQUE" | "TRANSFERENCIA" | "ESTORNO";

function validarValor(valorCentavos: number) {
  if (!Number.isInteger(valorCentavos) || valorCentavos <= 0) {
    throw new ErroNegocio("VALOR_INVALIDO", "O valor deve ser inteiro (centavos) e positivo.");
  }
}

function contaCaixa(tx: Tx) {
  const caixa = tx.select().from(contas).where(eq(contas.ehContaInterna, true)).get();
  if (!caixa) throw new ErroNegocio("CONTA_NAO_ENCONTRADA", "Conta interna (Caixa) não encontrada.");
  return caixa;
}

/**
 * Núcleo do sistema: registra uma transação por partidas dobradas.
 * Deve ser chamado DENTRO de db.transaction.
 */
function registrar(
  tx: Tx,
  dados: {
    tipo: TipoTransacao;
    chave: string;
    descricao?: string;
    transacaoOrigemId?: number;
    pernas: Perna[];
  },
) {
  // 1) Idempotência: mesma chave = mesmo resultado, sem repetir a operação
  const existente = tx
    .select()
    .from(transacoes)
    .where(eq(transacoes.chaveIdempotencia, dados.chave))
    .get();
  if (existente) return { transacao: existente, repetida: true };

  // 2) Partidas dobradas: soma dos débitos == soma dos créditos
  const soma = (n: Perna["natureza"]) =>
    dados.pernas.filter((p) => p.natureza === n).reduce((acc, p) => acc + p.valorCentavos, 0);
  if (soma("DEBITO") !== soma("CREDITO")) {
    throw new ErroNegocio("PARTIDAS_DESBALANCEADAS");
  }

  const transacao = tx
    .insert(transacoes)
    .values({
      tipo: dados.tipo,
      chaveIdempotencia: dados.chave,
      descricao: dados.descricao,
      transacaoOrigemId: dados.transacaoOrigemId,
    })
    .returning()
    .get();

  // 3) Para cada perna: valida conta, atualiza saldo (com versão) e grava o lançamento
  for (const perna of dados.pernas) {
    const conta = tx.select().from(contas).where(eq(contas.id, perna.contaId)).get();
    if (!conta) throw new ErroNegocio("CONTA_NAO_ENCONTRADA");
    if (conta.status !== "ATIVA") throw new ErroNegocio("CONTA_INATIVA");

    const delta = perna.natureza === "CREDITO" ? perna.valorCentavos : -perna.valorCentavos;
    const novoSaldo = conta.saldoCentavos + delta;
    if (!conta.ehContaInterna && novoSaldo < 0) throw new ErroNegocio("SALDO_INSUFICIENTE");

    const resultado = tx
      .update(contas)
      .set({ saldoCentavos: novoSaldo, versao: conta.versao + 1 })
      .where(and(eq(contas.id, conta.id), eq(contas.versao, conta.versao)))
      .run();
    if (resultado.changes !== 1) throw new ErroNegocio("CONFLITO_CONCORRENCIA");

    tx.insert(lancamentos)
      .values({
        transacaoId: transacao.id,
        contaId: conta.id,
        natureza: perna.natureza,
        valorCentavos: perna.valorCentavos,
      })
      .run();
  }

  return { transacao, repetida: false };
}

// Qualquer erro dentro do callback faz ROLLBACK de tudo (transação atômica).
// Obs.: com better-sqlite3 o callback é síncrono (sem async/await).
function executar<T>(fn: (tx: Tx) => T): T {
  return db.transaction(fn, { behavior: "immediate" });
}

export function depositar(contaId: number, valorCentavos: number, chave: string) {
  validarValor(valorCentavos);
  return executar((tx) =>
    registrar(tx, {
      tipo: "DEPOSITO",
      chave,
      pernas: [
        { contaId: contaCaixa(tx).id, natureza: "DEBITO", valorCentavos },
        { contaId, natureza: "CREDITO", valorCentavos },
      ],
    }),
  );
}

export function sacar(contaId: number, valorCentavos: number, chave: string) {
  validarValor(valorCentavos);
  return executar((tx) =>
    registrar(tx, {
      tipo: "SAQUE",
      chave,
      pernas: [
        { contaId, natureza: "DEBITO", valorCentavos },
        { contaId: contaCaixa(tx).id, natureza: "CREDITO", valorCentavos },
      ],
    }),
  );
}

export function transferir(
  origemId: number,
  destinoId: number,
  valorCentavos: number,
  chave: string,
  descricao?: string,
) {
  validarValor(valorCentavos);
  if (origemId === destinoId) throw new ErroNegocio("MESMA_CONTA");
  return executar((tx) =>
    registrar(tx, {
      tipo: "TRANSFERENCIA",
      chave,
      descricao,
      pernas: [
        { contaId: origemId, natureza: "DEBITO", valorCentavos },
        { contaId: destinoId, natureza: "CREDITO", valorCentavos },
      ],
    }),
  );
}

/**
 * Estorno: cria uma NOVA transação com os lançamentos invertidos e marca a original como ESTORNADA.
 * Nada é apagado nem alterado nos lançamentos originais (imutabilidade).
 * Falha se a reversão deixaria alguma conta de cliente negativa (ex.: o dinheiro já foi gasto).
 */
export function estornar(transacaoId: number, chave: string, motivo?: string) {
  return executar((tx) => {
    // Idempotência primeiro: repetir a mesma chave devolve o estorno já feito
    const jaFeito = tx
      .select()
      .from(transacoes)
      .where(eq(transacoes.chaveIdempotencia, chave))
      .get();
    if (jaFeito) return { transacao: jaFeito, repetida: true };

    const original = tx.select().from(transacoes).where(eq(transacoes.id, transacaoId)).get();
    if (!original) throw new ErroNegocio("TRANSACAO_NAO_ENCONTRADA", "Transação não encontrada.");
    if (original.tipo === "ESTORNO") {
      throw new ErroNegocio("TRANSACAO_NAO_ESTORNAVEL", "Um estorno não pode ser estornado.");
    }
    if (original.status !== "CONCLUIDA") {
      throw new ErroNegocio("TRANSACAO_JA_ESTORNADA", "Esta transação já foi estornada.");
    }

    const originais = tx.select().from(lancamentos).where(eq(lancamentos.transacaoId, transacaoId)).all();
    const pernas: Perna[] = originais.map((l) => ({
      contaId: l.contaId,
      natureza: l.natureza === "DEBITO" ? "CREDITO" : "DEBITO",
      valorCentavos: l.valorCentavos,
    }));

    const resultado = registrar(tx, {
      tipo: "ESTORNO",
      chave,
      descricao: motivo ?? `Estorno da transação ${transacaoId}`,
      transacaoOrigemId: transacaoId,
      pernas,
    });

    tx.update(transacoes).set({ status: "ESTORNADA" }).where(eq(transacoes.id, transacaoId)).run();
    return resultado;
  });
}

export function detalharTransacao(id: number) {
  const transacao = db.select().from(transacoes).where(eq(transacoes.id, id)).get();
  if (!transacao) throw new ErroNegocio("TRANSACAO_NAO_ENCONTRADA", "Transação não encontrada.");
  const itens = db.select().from(lancamentos).where(eq(lancamentos.transacaoId, id)).all();
  return { transacao, lancamentos: itens };
}
