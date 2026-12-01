import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import { estornar, sacar, transferir } from "../src/services/movimentacao.service.js";
import {
  buscarTransacao,
  chaveUnica,
  codigoDoErro,
  contarTransacoes,
  criarCliente,
  lancamentosDa,
  prepararBanco,
  prepararCenarioBase,
  saldo,
  somaDeTodosOsSaldos,
} from "./helpers.js";

beforeAll(() => prepararBanco());
beforeEach(() => prepararCenarioBase());

function cenarioComTransferencia() {
  const joao = criarCliente("Joao", 100_000);
  const maria = criarCliente("Maria");
  const original = transferir(joao.contaId, maria.contaId, 30_000, chaveUnica()).transacao;
  return { joao, maria, original };
}

describe("estorno", () => {
  it("inverte os saldos e marca a original como ESTORNADA", () => {
    const { joao, maria, original } = cenarioComTransferencia();

    const r = estornar(original.id, chaveUnica("estorno"), "pedido do cliente");

    expect(saldo(joao.contaId)).toBe(100_000);
    expect(saldo(maria.contaId)).toBe(0);
    expect(buscarTransacao(original.id).status).toBe("ESTORNADA");
    expect(r.transacao).toMatchObject({
      tipo: "ESTORNO",
      transacaoOrigemId: original.id,
      status: "CONCLUIDA",
      descricao: "pedido do cliente",
    });
    expect(somaDeTodosOsSaldos()).toBe(0);
  });

  it("não apaga nem altera os lançamentos originais (imutabilidade)", () => {
    const { original } = cenarioComTransferencia();
    const antes = lancamentosDa(original.id);

    estornar(original.id, chaveUnica("estorno"));

    expect(lancamentosDa(original.id)).toEqual(antes);
    expect(antes).toHaveLength(2);
  });

  it("os lançamentos do estorno são o inverso dos originais", () => {
    const { original } = cenarioComTransferencia();
    const r = estornar(original.id, chaveUnica("estorno"));

    for (const l of lancamentosDa(original.id)) {
      const inverso = lancamentosDa(r.transacao.id).find((x) => x.contaId === l.contaId)!;
      expect(inverso.valorCentavos).toBe(l.valorCentavos);
      expect(inverso.natureza).toBe(l.natureza === "DEBITO" ? "CREDITO" : "DEBITO");
    }
  });

  it("não estorna a mesma transação duas vezes", () => {
    const { original } = cenarioComTransferencia();
    estornar(original.id, chaveUnica("estorno"));

    expect(codigoDoErro(() => estornar(original.id, chaveUnica("estorno")))).toBe("TRANSACAO_JA_ESTORNADA");
  });

  it("repetir a mesma chave devolve o estorno já feito, sem estornar de novo", () => {
    const { joao, original } = cenarioComTransferencia();
    const chave = "estorno-repetido-001";

    const a = estornar(original.id, chave);
    const b = estornar(original.id, chave);

    expect(a.repetida).toBe(false);
    expect(b.repetida).toBe(true);
    expect(b.transacao.id).toBe(a.transacao.id);
    expect(saldo(joao.contaId)).toBe(100_000);
  });

  it("não permite estornar um estorno", () => {
    const { original } = cenarioComTransferencia();
    const estorno = estornar(original.id, chaveUnica("estorno")).transacao;

    expect(codigoDoErro(() => estornar(estorno.id, chaveUnica("estorno")))).toBe("TRANSACAO_NAO_ESTORNAVEL");
  });

  it("transação inexistente", () => {
    expect(codigoDoErro(() => estornar(999_999, chaveUnica("estorno")))).toBe("TRANSACAO_NAO_ENCONTRADA");
  });

  it("recusa o estorno se o dinheiro já foi gasto, sem deixar rastros", () => {
    const { joao, maria, original } = cenarioComTransferencia();
    sacar(maria.contaId, 30_000, chaveUnica()); // Maria já gastou
    const antes = contarTransacoes();

    expect(codigoDoErro(() => estornar(original.id, chaveUnica("estorno")))).toBe("SALDO_INSUFICIENTE");

    expect(buscarTransacao(original.id).status).toBe("CONCLUIDA"); // continua válida
    expect(contarTransacoes()).toBe(antes);
    expect(saldo(joao.contaId)).toBe(70_000);
    expect(saldo(maria.contaId)).toBe(0);
  });
});
