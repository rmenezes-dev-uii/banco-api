import type { FastifyReply, FastifyRequest } from "fastify";
import type { Transacao } from "../models/tipos.js";
import { auditar } from "../services/auditoria.service.js";
import { obterBeneficiario } from "../services/beneficiarios.service.js";
import {
  buscarContaDestino,
  extrato,
  listarContas,
  obterContaDoUsuario,
  saldoAtual,
} from "../services/contas.service.js";
import * as movimentacao from "../services/movimentacao.service.js";
import { contaView, extratoView, saldoView } from "../views/conta.view.js";
import { operacaoView } from "../views/transacao.view.js";

type Idempotencia = { "idempotency-key": string };

export type RotaConta = { Params: { id: number } };
export type RotaExtrato = {
  Params: { id: number };
  Querystring: { de?: string; ate?: string; pagina: number; limite: number };
};
export type RotaValor = {
  Params: { id: number };
  Body: { valorCentavos: number };
  Headers: Idempotencia;
};
export type RotaTransferencia = {
  Params: { id: number };
  Body: {
    beneficiarioId?: number;
    destinoAgencia?: string;
    destinoNumero?: string;
    valorCentavos: number;
    descricao?: string;
  };
  Headers: Idempotencia;
};

type Resultado = { transacao: Transacao; repetida: boolean };

const usuarioLogado = (req: FastifyRequest) => Number(req.user.sub);

// A chave inclui usuário, conta e operação: a mesma chave de outro usuário nunca colide
const chaveIdem = (usuarioId: number, contaId: number, op: string, chave: string) =>
  `${usuarioId}:${contaId}:${op}:${chave}`;

function responderOperacao(
  reply: FastifyReply,
  r: Resultado,
  usuarioId: number,
  ip: string,
  contaId: number,
) {
  if (!r.repetida) auditar(usuarioId, r.transacao.tipo, "transacoes", r.transacao.id, ip);
  return reply.code(r.repetida ? 200 : 201).send(operacaoView(r, saldoAtual(contaId)));
}

export async function listar(req: FastifyRequest) {
  return listarContas(usuarioLogado(req)).map(contaView);
}

export async function consultarSaldo(req: FastifyRequest<RotaConta>) {
  const conta = obterContaDoUsuario(req.params.id, usuarioLogado(req));
  return saldoView(conta);
}

export async function consultarExtrato(req: FastifyRequest<RotaExtrato>) {
  const conta = obterContaDoUsuario(req.params.id, usuarioLogado(req));
  return extratoView(extrato(conta.id, req.query));
}

export async function depositar(req: FastifyRequest<RotaValor>, reply: FastifyReply) {
  const uid = usuarioLogado(req);
  const conta = obterContaDoUsuario(req.params.id, uid);
  const r = movimentacao.depositar(
    conta.id,
    req.body.valorCentavos,
    chaveIdem(uid, conta.id, "DEP", req.headers["idempotency-key"]),
  );
  return responderOperacao(reply, r, uid, req.ip, conta.id);
}

export async function sacar(req: FastifyRequest<RotaValor>, reply: FastifyReply) {
  const uid = usuarioLogado(req);
  const conta = obterContaDoUsuario(req.params.id, uid);
  const r = movimentacao.sacar(
    conta.id,
    req.body.valorCentavos,
    chaveIdem(uid, conta.id, "SAQ", req.headers["idempotency-key"]),
  );
  return responderOperacao(reply, r, uid, req.ip, conta.id);
}

export async function transferir(req: FastifyRequest<RotaTransferencia>, reply: FastifyReply) {
  const uid = usuarioLogado(req);
  const origem = obterContaDoUsuario(req.params.id, uid);

  let agencia: string;
  let numero: string;
  if (req.body.beneficiarioId !== undefined) {
    const b = obterBeneficiario(uid, req.body.beneficiarioId);
    agencia = b.agencia;
    numero = b.numeroConta;
  } else {
    agencia = req.body.destinoAgencia!;
    numero = req.body.destinoNumero!;
  }

  const destino = buscarContaDestino(agencia, numero);
  const r = movimentacao.transferir(
    origem.id,
    destino.id,
    req.body.valorCentavos,
    chaveIdem(uid, origem.id, "TRF", req.headers["idempotency-key"]),
    req.body.descricao,
  );
  return responderOperacao(reply, r, uid, req.ip, origem.id);
}
