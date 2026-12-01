import { eq } from "drizzle-orm";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { buildApp } from "../src/app.js";
import { db } from "../src/db/index.js";
import { auditLogs, usuarios } from "../src/models/schema.js";
import { hashSenha } from "../src/lib/senha.js";
import { chaveUnica, cpfValidoUnico, prepararBanco, prepararCenarioBase } from "./helpers.js";

type App = Awaited<ReturnType<typeof buildApp>>;
let app: App;

beforeAll(async () => {
  prepararBanco();
  app = await buildApp();
  await app.ready();
});
afterAll(async () => {
  await app.close();
});
beforeEach(() => prepararCenarioBase());

// ------------------------------------------------------------------ utilitários

async function registrarELogar(nome: string, email: string) {
  const reg = await app.inject({
    method: "POST",
    url: "/auth/registrar",
    payload: { nome, cpf: cpfValidoUnico(), email, senha: "senha12345" },
  });
  const corpo = reg.json();
  const login = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email, senha: "senha12345" },
  });
  const token = login.json().token as string;
  return {
    usuarioId: corpo.usuario.id as number,
    contaId: corpo.conta.id as number,
    agencia: corpo.conta.agencia as string,
    numero: corpo.conta.numero as string,
    auth: { authorization: `Bearer ${token}` },
  };
}

type Cliente = Awaited<ReturnType<typeof registrarELogar>>;

const depositar = (c: Cliente, valorCentavos: number, chave = chaveUnica()) =>
  app.inject({
    method: "POST",
    url: `/contas/${c.contaId}/depositos`,
    headers: { ...c.auth, "idempotency-key": chave },
    payload: { valorCentavos },
  });

const transferir = (
  de: Cliente,
  para: { destinoAgencia: string; destinoNumero: string } | { beneficiarioId: number },
  valorCentavos: number,
  chave = chaveUnica(),
) =>
  app.inject({
    method: "POST",
    url: `/contas/${de.contaId}/transferencias`,
    headers: { ...de.auth, "idempotency-key": chave },
    payload: { ...para, valorCentavos },
  });

const saldoDe = async (c: Cliente) => {
  const r = await app.inject({ method: "GET", url: `/contas/${c.contaId}/saldo`, headers: c.auth });
  return r.json().saldoCentavos as number;
};

const destinoDe = (c: Cliente) => ({ destinoAgencia: c.agencia, destinoNumero: c.numero });

async function criarAdminELogar() {
  db.insert(usuarios)
    .values({
      nome: "Admin",
      cpf: "00000000000",
      email: "admin@teste.com",
      senhaHash: hashSenha("admin12345"),
      papel: "ADMIN",
    })
    .run();
  const login = await app.inject({
    method: "POST",
    url: "/auth/login",
    payload: { email: "admin@teste.com", senha: "admin12345" },
  });
  return { authorization: `Bearer ${login.json().token}` };
}

// ------------------------------------------------------------------ autenticação

describe("autenticação", () => {
  it("registra um cliente, abre a conta e permite login", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await app.inject({ method: "GET", url: "/contas", headers: ana.auth });

    expect(r.statusCode).toBe(200);
    expect(r.json()).toHaveLength(1);
    expect(r.json()[0]).toMatchObject({ id: ana.contaId, tipo: "CORRENTE", saldoCentavos: 0 });
  });

  it("rota protegida sem token devolve 401", async () => {
    const r = await app.inject({ method: "GET", url: "/contas" });
    expect(r.statusCode).toBe(401);
    expect(r.json().erro).toBe("NAO_AUTENTICADO");
  });

  it("token inválido devolve 401", async () => {
    const r = await app.inject({ method: "GET", url: "/contas", headers: { authorization: "Bearer abc.def.ghi" } });
    expect(r.statusCode).toBe(401);
  });

  it("recusa CPF inválido", async () => {
    const r = await app.inject({
      method: "POST",
      url: "/auth/registrar",
      payload: { nome: "Ana", cpf: "11111111111", email: "ana@teste.com", senha: "senha12345" },
    });
    expect(r.statusCode).toBe(400);
    expect(r.json().erro).toBe("CPF_INVALIDO");
  });

  it("recusa e-mail já cadastrado", async () => {
    await registrarELogar("Ana", "ana@teste.com");
    const r = await app.inject({
      method: "POST",
      url: "/auth/registrar",
      payload: { nome: "Outra Ana", cpf: cpfValidoUnico(), email: "ANA@teste.com", senha: "senha12345" },
    });
    expect(r.statusCode).toBe(409);
    expect(r.json().erro).toBe("USUARIO_JA_EXISTE");
  });

  it("recusa senha curta", async () => {
    const r = await app.inject({
      method: "POST",
      url: "/auth/registrar",
      payload: { nome: "Ana", cpf: cpfValidoUnico(), email: "ana@teste.com", senha: "123" },
    });
    expect(r.statusCode).toBe(400);
    expect(r.json().erro).toBe("REQUISICAO_INVALIDA");
  });

  it("login com senha errada e com e-mail inexistente dão a MESMA resposta", async () => {
    await registrarELogar("Ana", "ana@teste.com");
    const senhaErrada = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "ana@teste.com", senha: "errada123" },
    });
    const emailInexistente = await app.inject({
      method: "POST",
      url: "/auth/login",
      payload: { email: "ninguem@teste.com", senha: "errada123" },
    });
    expect(senhaErrada.statusCode).toBe(401);
    expect(emailInexistente.statusCode).toBe(401);
    expect(senhaErrada.json()).toEqual(emailInexistente.json());
  });

  it("registra login e falha de login na auditoria", async () => {
    await registrarELogar("Ana", "ana@teste.com");
    await app.inject({ method: "POST", url: "/auth/login", payload: { email: "ana@teste.com", senha: "errada123" } });

    expect(db.select().from(auditLogs).where(eq(auditLogs.acao, "LOGIN")).all()).toHaveLength(1);
    expect(db.select().from(auditLogs).where(eq(auditLogs.acao, "LOGIN_FALHA")).all()).toHaveLength(1);
  });
});

// ----------------------------------------------------- contas e movimentações

describe("movimentações via API", () => {
  it("depósito aumenta o saldo e aparece no extrato", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await depositar(ana, 25_000);

    expect(r.statusCode).toBe(201);
    expect(r.json()).toMatchObject({ tipo: "DEPOSITO", repetida: false, saldoCentavos: 25_000 });
    expect(await saldoDe(ana)).toBe(25_000);

    const ext = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato`, headers: ana.auth });
    expect(ext.json().itens).toHaveLength(1);
    expect(ext.json().itens[0]).toMatchObject({ natureza: "CREDITO", valorCentavos: 25_000, tipo: "DEPOSITO" });
  });

  it("transferência: 201 na primeira vez e 200 'repetida' na segunda (mesma chave)", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    await depositar(ana, 100_000);

    const chave = "transferencia-api-001";
    const a = await transferir(ana, destinoDe(bruno), 50_000, chave);
    const b = await transferir(ana, destinoDe(bruno), 50_000, chave);

    expect(a.statusCode).toBe(201);
    expect(a.json().repetida).toBe(false);
    expect(b.statusCode).toBe(200);
    expect(b.json().repetida).toBe(true);
    expect(b.json().transacaoId).toBe(a.json().transacaoId);
    expect(await saldoDe(ana)).toBe(50_000);
    expect(await saldoDe(bruno)).toBe(50_000);
  });

  it("a mesma Idempotency-Key usada por usuários diferentes não colide", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");

    const a = await depositar(ana, 1_000, "chave-igual-12345");
    const b = await depositar(bruno, 2_000, "chave-igual-12345");

    expect(a.statusCode).toBe(201);
    expect(b.statusCode).toBe(201);
    expect(await saldoDe(bruno)).toBe(2_000);
  });

  it("exige o header Idempotency-Key", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await app.inject({
      method: "POST",
      url: `/contas/${ana.contaId}/depositos`,
      headers: ana.auth,
      payload: { valorCentavos: 100 },
    });
    expect(r.statusCode).toBe(400);
  });

  it.each([0, -100, 10.5])("recusa valor inválido (%s)", async (valor) => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await depositar(ana, valor);
    expect(r.statusCode).toBe(400);
  });

  it("saldo insuficiente devolve 422", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    await depositar(ana, 1_000);

    const r = await transferir(ana, destinoDe(bruno), 1_001);
    expect(r.statusCode).toBe(422);
    expect(r.json().erro).toBe("SALDO_INSUFICIENTE");
    expect(await saldoDe(ana)).toBe(1_000);
  });

  it("destino inexistente devolve 404", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    await depositar(ana, 1_000);
    const r = await transferir(ana, { destinoAgencia: "0001", destinoNumero: "999999-9" }, 100);
    expect(r.statusCode).toBe(404);
    expect(await saldoDe(ana)).toBe(1_000);
  });

  it("um cliente não enxerga nem movimenta a conta de outro (404)", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    await depositar(ana, 10_000);

    const saldoAlheio = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/saldo`, headers: bruno.auth });
    const extratoAlheio = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato`, headers: bruno.auth });
    const saqueAlheio = await app.inject({
      method: "POST",
      url: `/contas/${ana.contaId}/saques`,
      headers: { ...bruno.auth, "idempotency-key": chaveUnica() },
      payload: { valorCentavos: 100 },
    });
    const transferenciaAlheia = await app.inject({
      method: "POST",
      url: `/contas/${ana.contaId}/transferencias`,
      headers: { ...bruno.auth, "idempotency-key": chaveUnica() },
      payload: { ...destinoDe(bruno), valorCentavos: 100 },
    });

    expect(saldoAlheio.statusCode).toBe(404);
    expect(extratoAlheio.statusCode).toBe(404);
    expect(saqueAlheio.statusCode).toBe(404);
    expect(transferenciaAlheia.statusCode).toBe(404);
    expect(await saldoDe(ana)).toBe(10_000);
  });

  it("extrato paginado, do mais recente para o mais antigo", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    for (const v of [100, 200, 300]) await depositar(ana, v);

    const p1 = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato?limite=2&pagina=1`, headers: ana.auth });
    const p2 = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato?limite=2&pagina=2`, headers: ana.auth });

    expect(p1.json().itens.map((i: { valorCentavos: number }) => i.valorCentavos)).toEqual([300, 200]);
    expect(p2.json().itens.map((i: { valorCentavos: number }) => i.valorCentavos)).toEqual([100]);
  });

  it("extrato com data inválida devolve 400", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato?de=2026-13-45`, headers: ana.auth });
    expect(r.statusCode).toBe(400);
    expect(r.json().erro).toBe("DATA_INVALIDA");
  });
});

// ----------------------------------------------------------------- beneficiários

describe("beneficiários", () => {
  it("cadastra usando o nome do titular da conta e permite transferir por beneficiarioId", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno Souza", "bruno@teste.com");
    await depositar(ana, 10_000);

    const criar = await app.inject({
      method: "POST",
      url: "/beneficiarios",
      headers: ana.auth,
      payload: { agencia: bruno.agencia, numeroConta: bruno.numero, apelido: "Bruno amigo" },
    });
    expect(criar.statusCode).toBe(201);
    expect(criar.json()).toMatchObject({ nome: "Bruno Souza", apelido: "Bruno amigo" });

    const t = await transferir(ana, { beneficiarioId: criar.json().id }, 2_500);
    expect(t.statusCode).toBe(201);
    expect(await saldoDe(bruno)).toBe(2_500);
  });

  it("recusa duplicado, a própria conta e conta inexistente", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const corpo = { agencia: bruno.agencia, numeroConta: bruno.numero };
    const post = (payload: object) =>
      app.inject({ method: "POST", url: "/beneficiarios", headers: ana.auth, payload });

    expect((await post(corpo)).statusCode).toBe(201);
    expect((await post(corpo)).statusCode).toBe(409);
    expect((await post({ agencia: ana.agencia, numeroConta: ana.numero })).statusCode).toBe(400);
    expect((await post({ agencia: "0001", numeroConta: "999999-9" })).statusCode).toBe(404);
  });

  it("cada cliente só vê e remove os próprios beneficiários", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const carla = await registrarELogar("Carla", "carla@teste.com");

    const criar = await app.inject({
      method: "POST",
      url: "/beneficiarios",
      headers: ana.auth,
      payload: { agencia: carla.agencia, numeroConta: carla.numero },
    });
    const id = criar.json().id;

    const listaBruno = await app.inject({ method: "GET", url: "/beneficiarios", headers: bruno.auth });
    expect(listaBruno.json()).toHaveLength(0);

    const removerComoBruno = await app.inject({ method: "DELETE", url: `/beneficiarios/${id}`, headers: bruno.auth });
    expect(removerComoBruno.statusCode).toBe(404);

    const removerComoAna = await app.inject({ method: "DELETE", url: `/beneficiarios/${id}`, headers: ana.auth });
    expect(removerComoAna.statusCode).toBe(204);

    const listaAna = await app.inject({ method: "GET", url: "/beneficiarios", headers: ana.auth });
    expect(listaAna.json()).toHaveLength(0);
  });

  it("não transfere usando beneficiário de outra pessoa", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const carla = await registrarELogar("Carla", "carla@teste.com");
    await depositar(bruno, 5_000);

    const criar = await app.inject({
      method: "POST",
      url: "/beneficiarios",
      headers: ana.auth,
      payload: { agencia: carla.agencia, numeroConta: carla.numero },
    });

    const r = await transferir(bruno, { beneficiarioId: criar.json().id }, 100);
    expect(r.statusCode).toBe(404);
    expect(r.json().erro).toBe("BENEFICIARIO_NAO_ENCONTRADO");
  });
});

// ------------------------------------------------------------ administração

describe("administração e estorno", () => {
  it("cliente comum recebe 403 nas rotas de administrador", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const r = await app.inject({ method: "GET", url: "/admin/transacoes/1", headers: ana.auth });
    expect(r.statusCode).toBe(403);
    expect(r.json().erro).toBe("ACESSO_NEGADO");
  });

  it("sem token nas rotas de administrador devolve 401", async () => {
    const r = await app.inject({ method: "GET", url: "/admin/transacoes/1" });
    expect(r.statusCode).toBe(401);
  });

  it("administrador estorna uma transferência e os saldos voltam ao que eram", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const admin = await criarAdminELogar();
    await depositar(ana, 100_000);

    const t = await transferir(ana, destinoDe(bruno), 30_000);
    const transacaoId = t.json().transacaoId as number;
    expect(await saldoDe(ana)).toBe(70_000);

    const estorno = await app.inject({
      method: "POST",
      url: `/admin/transacoes/${transacaoId}/estorno`,
      headers: { ...admin, "idempotency-key": chaveUnica("estorno") },
      payload: { motivo: "transferência feita por engano" },
    });
    expect(estorno.statusCode).toBe(201);
    expect(estorno.json()).toMatchObject({ tipo: "ESTORNO", transacaoOriginalId: transacaoId });
    expect(await saldoDe(ana)).toBe(100_000);
    expect(await saldoDe(bruno)).toBe(0);

    // A transação original aparece como ESTORNADA, com os lançamentos intactos
    const detalhe = await app.inject({ method: "GET", url: `/admin/transacoes/${transacaoId}`, headers: admin });
    expect(detalhe.json().transacao.status).toBe("ESTORNADA");
    expect(detalhe.json().lancamentos).toHaveLength(2);

    // O cliente vê o estorno no extrato
    const ext = await app.inject({ method: "GET", url: `/contas/${ana.contaId}/extrato`, headers: ana.auth });
    expect(ext.json().itens[0]).toMatchObject({ tipo: "ESTORNO", natureza: "CREDITO", valorCentavos: 30_000 });
  });

  it("não estorna duas vezes (409) e a mesma chave é idempotente (200)", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const admin = await criarAdminELogar();
    await depositar(ana, 10_000);
    const id = (await transferir(ana, destinoDe(bruno), 1_000)).json().transacaoId as number;

    const estornar = (chave: string) =>
      app.inject({
        method: "POST",
        url: `/admin/transacoes/${id}/estorno`,
        headers: { ...admin, "idempotency-key": chave },
        payload: {},
      });

    expect((await estornar("estorno-chave-0001")).statusCode).toBe(201);
    expect((await estornar("estorno-chave-0001")).statusCode).toBe(200);
    const outra = await estornar("estorno-chave-0002");
    expect(outra.statusCode).toBe(409);
    expect(outra.json().erro).toBe("TRANSACAO_JA_ESTORNADA");
  });

  it("recusa estorno quando o destinatário já gastou o dinheiro (422)", async () => {
    const ana = await registrarELogar("Ana", "ana@teste.com");
    const bruno = await registrarELogar("Bruno", "bruno@teste.com");
    const admin = await criarAdminELogar();
    await depositar(ana, 10_000);
    const id = (await transferir(ana, destinoDe(bruno), 4_000)).json().transacaoId as number;

    await app.inject({
      method: "POST",
      url: `/contas/${bruno.contaId}/saques`,
      headers: { ...bruno.auth, "idempotency-key": chaveUnica() },
      payload: { valorCentavos: 4_000 },
    });

    const r = await app.inject({
      method: "POST",
      url: `/admin/transacoes/${id}/estorno`,
      headers: { ...admin, "idempotency-key": chaveUnica("estorno") },
      payload: {},
    });
    expect(r.statusCode).toBe(422);
    expect(r.json().erro).toBe("SALDO_INSUFICIENTE");
    expect(await saldoDe(ana)).toBe(6_000);
  });
});
