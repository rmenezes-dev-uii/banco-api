import { sql } from "drizzle-orm";
import {
  sqliteTable,
  text,
  integer,
  index,
  unique,
  check,
} from "drizzle-orm/sqlite-core";

/**
 * Convenções:
 *  - Valores em CENTAVOS (inteiro). R$ 500,00 = 50000. Nunca usar float para dinheiro.
 *  - Saldo visto pelo cliente: CRÉDITO aumenta, DÉBITO diminui.
 *  - Lançamentos são imutáveis: nunca UPDATE/DELETE, erros se corrigem com estorno.
 */

const id = () => integer("id").primaryKey({ autoIncrement: true });
const criadoEm = () =>
  text("criado_em")
    .notNull()
    .default(sql`CURRENT_TIMESTAMP`);

// ---------------------------------------------------------------- Usuários

export const usuarios = sqliteTable("usuarios", {
  id: id(),
  nome: text("nome").notNull(),
  cpf: text("cpf").notNull().unique(),
  email: text("email").notNull().unique(),
  senhaHash: text("senha_hash").notNull(),
  papel: text("papel", { enum: ["CLIENTE", "ADMIN"] })
    .notNull()
    .default("CLIENTE"),
  criadoEm: criadoEm(),
});

export const enderecos = sqliteTable("enderecos", {
  id: id(),
  usuarioId: integer("usuario_id")
    .notNull()
    .references(() => usuarios.id, { onDelete: "cascade" }),
  logradouro: text("logradouro").notNull(),
  numero: text("numero").notNull(),
  complemento: text("complemento"),
  cidade: text("cidade").notNull(),
  uf: text("uf").notNull(),
  cep: text("cep").notNull(),
});

// ------------------------------------------------------------------ Contas

export const tiposContas = sqliteTable("tipos_contas", {
  id: id(),
  nome: text("nome").notNull().unique(), // CORRENTE, POUPANCA
  descricao: text("descricao"),
  limiteChequeEspecialCentavos: integer("limite_cheque_especial_centavos")
    .notNull()
    .default(0),
});

export const contas = sqliteTable(
  "contas",
  {
    id: id(),
    // null = conta interna do banco (ex.: Caixa), sem dono cliente
    usuarioId: integer("usuario_id").references(() => usuarios.id),
    tipoContaId: integer("tipo_conta_id")
      .notNull()
      .references(() => tiposContas.id),
    agencia: text("agencia").notNull(),
    numero: text("numero").notNull(),
    // Cache do saldo. A fonte da verdade são os lançamentos.
    saldoCentavos: integer("saldo_centavos").notNull().default(0),
    // Controle de concorrência otimista
    versao: integer("versao").notNull().default(0),
    status: text("status", { enum: ["ATIVA", "BLOQUEADA", "ENCERRADA"] })
      .notNull()
      .default("ATIVA"),
    ehContaInterna: integer("eh_conta_interna", { mode: "boolean" })
      .notNull()
      .default(false),
    criadoEm: criadoEm(),
  },
  (t) => [
    unique("uq_contas_agencia_numero").on(t.agencia, t.numero),
    index("idx_contas_usuario").on(t.usuarioId),
    // Contas de clientes nunca ficam negativas (contas internas podem)
    check(
      "ck_contas_saldo_nao_negativo",
      sql`${t.ehContaInterna} = 1 OR ${t.saldoCentavos} >= 0`,
    ),
  ],
);

// -------------------------------------------------- Transações e lançamentos

export const transacoes = sqliteTable(
  "transacoes",
  {
    id: id(),
    tipo: text("tipo", {
      enum: ["DEPOSITO", "SAQUE", "TRANSFERENCIA", "ESTORNO"],
    }).notNull(),
    // Protege contra requisições duplicadas (enviada pelo cliente no header)
    chaveIdempotencia: text("chave_idempotencia").notNull().unique(),
    status: text("status", { enum: ["CONCLUIDA", "ESTORNADA"] })
      .notNull()
      .default("CONCLUIDA"),
    descricao: text("descricao"),
    // Preenchido apenas em ESTORNO: aponta para a transação original
    transacaoOrigemId: integer("transacao_origem_id"),
    criadoEm: criadoEm(),
  },
  (t) => [index("idx_transacoes_criado_em").on(t.criadoEm)],
);

export const lancamentos = sqliteTable(
  "lancamentos",
  {
    id: id(),
    transacaoId: integer("transacao_id")
      .notNull()
      .references(() => transacoes.id),
    contaId: integer("conta_id")
      .notNull()
      .references(() => contas.id),
    natureza: text("natureza", { enum: ["DEBITO", "CREDITO"] }).notNull(),
    valorCentavos: integer("valor_centavos").notNull(), // sempre positivo
    criadoEm: criadoEm(),
  },
  (t) => [
    index("idx_lancamentos_conta_data").on(t.contaId, t.criadoEm),
    index("idx_lancamentos_transacao").on(t.transacaoId),
    check("ck_lancamentos_valor_positivo", sql`${t.valorCentavos} > 0`),
  ],
);

// ----------------------------------------------------- Demais funcionalidades

export const beneficiarios = sqliteTable(
  "beneficiarios",
  {
    id: id(),
    usuarioId: integer("usuario_id")
      .notNull()
      .references(() => usuarios.id, { onDelete: "cascade" }),
    nome: text("nome").notNull(),
    banco: text("banco").notNull(),
    agencia: text("agencia").notNull(),
    numeroConta: text("numero_conta").notNull(),
    apelido: text("apelido"),
    criadoEm: criadoEm(),
  },
  (t) => [index("idx_beneficiarios_usuario").on(t.usuarioId)],
);

export const cartoes = sqliteTable("cartoes", {
  id: id(),
  contaId: integer("conta_id")
    .notNull()
    .references(() => contas.id),
  // Nunca armazenar o número completo do cartão
  ultimos4: text("ultimos4").notNull(),
  bandeira: text("bandeira", { enum: ["VISA", "MASTERCARD", "ELO"] }).notNull(),
  validade: text("validade").notNull(), // MM/AAAA
  status: text("status", { enum: ["ATIVO", "BLOQUEADO", "CANCELADO"] })
    .notNull()
    .default("ATIVO"),
  criadoEm: criadoEm(),
});

export const emprestimos = sqliteTable("emprestimos", {
  id: id(),
  contaId: integer("conta_id")
    .notNull()
    .references(() => contas.id),
  valorCentavos: integer("valor_centavos").notNull(),
  taxaMensalBps: integer("taxa_mensal_bps").notNull(), // pontos-base: 150 = 1,50% a.m.
  parcelas: integer("parcelas").notNull(),
  status: text("status", {
    enum: ["SOLICITADO", "APROVADO", "NEGADO", "QUITADO"],
  })
    .notNull()
    .default("SOLICITADO"),
  criadoEm: criadoEm(),
});

export const auditLogs = sqliteTable(
  "audit_logs",
  {
    id: id(),
    usuarioId: integer("usuario_id").references(() => usuarios.id),
    acao: text("acao").notNull(), // ex.: LOGIN, TRANSFERENCIA
    entidade: text("entidade"),
    entidadeId: integer("entidade_id"),
    ip: text("ip"),
    criadoEm: criadoEm(),
  },
  (t) => [index("idx_audit_usuario_data").on(t.usuarioId, t.criadoEm)],
);
