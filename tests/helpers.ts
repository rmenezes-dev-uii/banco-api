import { eq } from "drizzle-orm";
import { migrate } from "drizzle-orm/better-sqlite3/migrator";
import { db } from "../src/db/index.js";
import {
  auditLogs,
  beneficiarios,
  cartoes,
  contas,
  emprestimos,
  enderecos,
  lancamentos,
  tiposContas,
  transacoes,
  usuarios,
} from "../src/models/schema.js";
import { ErroNegocio } from "../src/lib/erros.js";
import { depositar } from "../src/services/movimentacao.service.js";

/** Cria as tabelas no banco em memória a partir das migrations geradas (pasta ./drizzle). */
export function prepararBanco() {
  migrate(db, { migrationsFolder: "./drizzle" });
}

export function limparBanco() {
  // Ordem respeita as chaves estrangeiras
  db.delete(auditLogs).run();
  db.delete(lancamentos).run();
  db.delete(transacoes).run();
  db.delete(cartoes).run();
  db.delete(emprestimos).run();
  db.delete(beneficiarios).run();
  db.delete(enderecos).run();
  db.delete(contas).run();
  db.delete(usuarios).run();
  db.delete(tiposContas).run();
}

/** Banco limpo + tipo de conta CORRENTE + conta interna "Caixa". */
export function prepararCenarioBase() {
  limparBanco();
  const [corrente] = db.insert(tiposContas).values({ nome: "CORRENTE" }).returning().all();
  db.insert(contas)
    .values({ tipoContaId: corrente.id, agencia: "0001", numero: "000000-0", ehContaInterna: true })
    .run();
}

// ------------------------------------------------------------ dados de teste

let contadorCpf = 0;
let contadorConta = 0;
let contadorChave = 0;

/** Gera um CPF válido e único (calcula os dígitos verificadores). */
export function cpfValidoUnico(): string {
  contadorCpf++;
  const base = String(100000000 + contadorCpf);
  const dv = (digitos: string, pesoInicial: number) => {
    let soma = 0;
    for (let i = 0; i < digitos.length; i++) soma += Number(digitos[i]) * (pesoInicial - i);
    const resto = (soma * 10) % 11;
    return resto === 10 ? 0 : resto;
  };
  const d1 = dv(base, 10);
  const d2 = dv(base + d1, 11);
  return `${base}${d1}${d2}`;
}

export function chaveUnica(prefixo = "chave"): string {
  contadorChave++;
  return `${prefixo}-teste-${contadorChave}`;
}

/** Cria cliente + conta direto no banco (sem passar pela API). Opcionalmente já com saldo. */
export function criarCliente(nome: string, saldoCentavos = 0) {
  const tipo = db.select().from(tiposContas).get()!;
  contadorConta++;
  const usuario = db
    .insert(usuarios)
    .values({
      nome,
      cpf: cpfValidoUnico(),
      email: `${nome.toLowerCase().replace(/\W/g, "")}${contadorConta}@teste.com`,
      senhaHash: "hash-falso",
    })
    .returning()
    .get();
  const conta = db
    .insert(contas)
    .values({
      usuarioId: usuario.id,
      tipoContaId: tipo.id,
      agencia: "0001",
      numero: `T${String(contadorConta).padStart(5, "0")}-0`,
    })
    .returning()
    .get();
  if (saldoCentavos > 0) depositar(conta.id, saldoCentavos, chaveUnica("setup"));
  return { usuario, contaId: conta.id, agencia: conta.agencia, numero: conta.numero };
}

// ----------------------------------------------------------------- consultas

export function saldo(contaId: number): number {
  return db.select().from(contas).where(eq(contas.id, contaId)).get()!.saldoCentavos;
}

/** Saldo recalculado a partir dos lançamentos (a "fonte da verdade"). */
export function saldoPelosLancamentos(contaId: number): number {
  return db
    .select()
    .from(lancamentos)
    .where(eq(lancamentos.contaId, contaId))
    .all()
    .reduce((acc, l) => acc + (l.natureza === "CREDITO" ? l.valorCentavos : -l.valorCentavos), 0);
}

export function somaDeTodosOsSaldos(): number {
  return db
    .select()
    .from(contas)
    .all()
    .reduce((acc, c) => acc + c.saldoCentavos, 0);
}

export const contarTransacoes = () => db.select().from(transacoes).all().length;
export const contarLancamentos = () => db.select().from(lancamentos).all().length;

export function buscarTransacao(id: number) {
  return db.select().from(transacoes).where(eq(transacoes.id, id)).get()!;
}

export function lancamentosDa(transacaoId: number) {
  return db.select().from(lancamentos).where(eq(lancamentos.transacaoId, transacaoId)).all();
}

/** Executa a função e devolve o código do ErroNegocio lançado (ou "NENHUM_ERRO"). */
export function codigoDoErro(fn: () => unknown): string {
  try {
    fn();
  } catch (e) {
    return e instanceof ErroNegocio ? e.codigo : `ERRO_INESPERADO: ${String(e)}`;
  }
  return "NENHUM_ERRO";
}
