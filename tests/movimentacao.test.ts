import { eq } from "drizzle-orm";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "../src/db/index.js";
import { contas, lancamentos } from "../src/models/schema.js";
import { depositar, sacar, transferir } from "../src/services/movimentacao.service.js";
import {
  chaveUnica,
  codigoDoErro,
  contarLancamentos,
  contarTransacoes,
  criarCliente,
  lancamentosDa,
  prepararBanco,
  prepararCenarioBase,
  saldo,
  saldoPelosLancamentos,
  somaDeTodosOsSaldos,
} from "./helpers.js";

beforeAll(() => prepararBanco());
beforeEach(() => prepararCenarioBase());

describe("depósito e saque", () => {
  it("depósito credita o cliente e debita a conta interna (Caixa)", () => {
    const { contaId } = criarCliente("Joao");
    const r = depositar(contaId, 10_000, chaveUnica());

    expect(r.repetida).toBe(false);
    expect(saldo(contaId)).toBe(10_000);
    expect(somaDeTodosOsSaldos()).toBe(0); // partidas dobradas: o sistema fecha em zero
    expect(lancamentosDa(r.transacao.id)).toHaveLength(2);
  });

  it("saque debita o cliente", () => {
    const { contaId } = criarCliente("Joao", 10_000);
    sacar(contaId, 4_000, chaveUnica());

    expect(saldo(contaId)).toBe(6_000);
    expect(somaDeTodosOsSaldos()).toBe(0);
  });

  it("saque maior que o saldo é recusado e nada muda", () => {
    const { contaId } = criarCliente("Joao", 1_000);
    const antes = { t: contarTransacoes(), l: contarLancamentos() };

    expect(codigoDoErro(() => sacar(contaId, 1_001, chaveUnica()))).toBe("SALDO_INSUFICIENTE");
    expect(saldo(contaId)).toBe(1_000);
    expect(contarTransacoes()).toBe(antes.t);
    expect(contarLancamentos()).toBe(antes.l);
  });
});

describe("transferência (partidas dobradas)", () => {
  it("gera um débito e um crédito do mesmo valor na mesma transação", () => {
    const joao = criarCliente("Joao", 100_000);
    const maria = criarCliente("Maria");

    const r = transferir(joao.contaId, maria.contaId, 50_000, chaveUnica(), "teste");
    const itens = lancamentosDa(r.transacao.id);

    expect(saldo(joao.contaId)).toBe(50_000);
    expect(saldo(maria.contaId)).toBe(50_000);
    expect(itens).toHaveLength(2);
    expect(itens.find((l) => l.natureza === "DEBITO")).toMatchObject({
      contaId: joao.contaId,
      valorCentavos: 50_000,
    });
    expect(itens.find((l) => l.natureza === "CREDITO")).toMatchObject({
      contaId: maria.contaId,
      valorCentavos: 50_000,
    });
    expect(somaDeTodosOsSaldos()).toBe(0);
  });

  it("recusa saldo insuficiente sem deixar rastros (rollback)", () => {
    const joao = criarCliente("Joao", 1_000);
    const maria = criarCliente("Maria");
    const antes = { t: contarTransacoes(), l: contarLancamentos() };

    expect(codigoDoErro(() => transferir(joao.contaId, maria.contaId, 1_001, chaveUnica()))).toBe(
      "SALDO_INSUFICIENTE",
    );
    expect(saldo(joao.contaId)).toBe(1_000);
    expect(saldo(maria.contaId)).toBe(0);
    expect(contarTransacoes()).toBe(antes.t);
    expect(contarLancamentos()).toBe(antes.l);
  });

  it("falha no meio da operação desfaz TUDO (o débito da origem não fica)", () => {
    const joao = criarCliente("Joao", 100_000);
    const maria = criarCliente("Maria");
    db.update(contas).set({ status: "BLOQUEADA" }).where(eq(contas.id, maria.contaId)).run();
    const antes = { t: contarTransacoes(), l: contarLancamentos() };

    // O débito do João acontece primeiro; o crédito na conta bloqueada falha depois
    expect(codigoDoErro(() => transferir(joao.contaId, maria.contaId, 30_000, chaveUnica()))).toBe(
      "CONTA_INATIVA",
    );
    expect(saldo(joao.contaId)).toBe(100_000);
    expect(contarTransacoes()).toBe(antes.t);
    expect(contarLancamentos()).toBe(antes.l);
  });

  it("conta de destino inexistente desfaz tudo", () => {
    const joao = criarCliente("Joao", 100_000);
    const antes = { t: contarTransacoes(), l: contarLancamentos() };

    expect(codigoDoErro(() => transferir(joao.contaId, 999_999, 1_000, chaveUnica()))).toBe(
      "CONTA_NAO_ENCONTRADA",
    );
    expect(saldo(joao.contaId)).toBe(100_000);
    expect(contarTransacoes()).toBe(antes.t);
    expect(contarLancamentos()).toBe(antes.l);
  });

  it("não permite transferir para a própria conta", () => {
    const joao = criarCliente("Joao", 1_000);
    expect(codigoDoErro(() => transferir(joao.contaId, joao.contaId, 100, chaveUnica()))).toBe("MESMA_CONTA");
  });

  it.each([0, -5, 10.5, Number.NaN])("recusa valor inválido (%s)", (valor) => {
    const joao = criarCliente("Joao", 1_000);
    const maria = criarCliente("Maria");
    expect(codigoDoErro(() => transferir(joao.contaId, maria.contaId, valor, chaveUnica()))).toBe(
      "VALOR_INVALIDO",
    );
  });
});

describe("idempotência (proteção contra duplicidade)", () => {
  it("a mesma chave não executa a transferência duas vezes", () => {
    const joao = criarCliente("Joao", 100_000);
    const maria = criarCliente("Maria");
    const chave = "transferencia-duplicada-001";

    const primeira = transferir(joao.contaId, maria.contaId, 40_000, chave);
    const segunda = transferir(joao.contaId, maria.contaId, 40_000, chave);

    expect(primeira.repetida).toBe(false);
    expect(segunda.repetida).toBe(true);
    expect(segunda.transacao.id).toBe(primeira.transacao.id);
    expect(saldo(joao.contaId)).toBe(60_000); // debitou UMA vez
    expect(saldo(maria.contaId)).toBe(40_000);
    expect(lancamentosDa(primeira.transacao.id)).toHaveLength(2);
  });

  it("chaves diferentes são operações diferentes", () => {
    const joao = criarCliente("Joao", 100_000);
    const maria = criarCliente("Maria");

    transferir(joao.contaId, maria.contaId, 10_000, chaveUnica());
    transferir(joao.contaId, maria.contaId, 10_000, chaveUnica());

    expect(saldo(maria.contaId)).toBe(20_000);
  });
});

describe("consistência do saldo", () => {
  it("o saldo guardado sempre bate com a soma dos lançamentos", () => {
    const joao = criarCliente("Joao", 100_000);
    const maria = criarCliente("Maria", 20_000);

    transferir(joao.contaId, maria.contaId, 33_333, chaveUnica());
    sacar(maria.contaId, 1_234, chaveUnica());
    depositar(joao.contaId, 777, chaveUnica());

    for (const id of [joao.contaId, maria.contaId]) {
      expect(saldo(id)).toBe(saldoPelosLancamentos(id));
    }
  });

  it("o próprio banco recusa saldo negativo de cliente (restrição CHECK)", () => {
    const { contaId } = criarCliente("Joao", 100);
    expect(() =>
      db.update(contas).set({ saldoCentavos: -1 }).where(eq(contas.id, contaId)).run(),
    ).toThrow();
  });

  it("o próprio banco recusa lançamento com valor zero (restrição CHECK)", () => {
    const { contaId } = criarCliente("Joao");
    const r = depositar(contaId, 100, chaveUnica());
    expect(() =>
      db
        .insert(lancamentos)
        .values({ transacaoId: r.transacao.id, contaId, natureza: "CREDITO", valorCentavos: 0 })
        .run(),
    ).toThrow();
  });
});

describe("simulação aleatória (invariantes)", () => {
  // Gerador pseudoaleatório com semente fixa: o teste é sempre reproduzível
  function mulberry32(semente: number) {
    return () => {
      semente |= 0;
      semente = (semente + 0x6d2b79f5) | 0;
      let t = Math.imul(semente ^ (semente >>> 15), 1 | semente);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  it("após 400 operações aleatórias, nenhuma regra é violada", async () => {
    const { estornar } = await import("../src/services/movimentacao.service.js");
    const sorteio = mulberry32(2026);
    const clientes = [1, 2, 3, 4].map((n) => criarCliente(`Cliente${n}`, 50_000));
    const transacoesCriadas: number[] = [];
    let executadas = 0;
    let recusadas = 0;

    for (let i = 0; i < 400; i++) {
      const a = clientes[Math.floor(sorteio() * clientes.length)];
      const b = clientes[Math.floor(sorteio() * clientes.length)];
      const valor = Math.floor(sorteio() * 40_000) + 1;
      const op = sorteio();

      try {
        let r;
        if (op < 0.5) r = transferir(a.contaId, b.contaId, valor, `rnd-${i}`);
        else if (op < 0.65) r = sacar(a.contaId, valor, `rnd-${i}`);
        else if (op < 0.8) r = depositar(a.contaId, valor, `rnd-${i}`);
        else if (transacoesCriadas.length > 0) {
          const alvo = transacoesCriadas[Math.floor(sorteio() * transacoesCriadas.length)];
          r = estornar(alvo, `rnd-${i}`);
        } else continue;

        executadas++;
        if (!r.repetida) transacoesCriadas.push(r.transacao.id);
      } catch (e) {
        // Só erros de negócio são esperados (saldo insuficiente, já estornada, etc.)
        expect((e as Error).name).toBe("ErroNegocio");
        recusadas++;
      }
    }

    expect(executadas).toBeGreaterThan(50);
    expect(recusadas).toBeGreaterThan(0);

    // Invariantes
    expect(somaDeTodosOsSaldos()).toBe(0);
    for (const c of db.select().from(contas).all()) {
      expect(c.saldoCentavos).toBe(saldoPelosLancamentos(c.id));
      if (!c.ehContaInterna) expect(c.saldoCentavos).toBeGreaterThanOrEqual(0);
    }
  });
});
