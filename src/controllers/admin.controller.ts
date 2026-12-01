import type { FastifyReply, FastifyRequest } from "fastify";
import { auditar } from "../services/auditoria.service.js";
import { detalharTransacao, estornar } from "../services/movimentacao.service.js";
import { estornoView, transacaoDetalheView } from "../views/transacao.view.js";

export type RotaTransacao = { Params: { id: number } };
export type RotaEstorno = {
  Params: { id: number };
  Body: { motivo?: string };
  Headers: { "idempotency-key": string };
};

export async function detalhar(req: FastifyRequest<RotaTransacao>) {
  return transacaoDetalheView(detalharTransacao(req.params.id));
}

export async function estornarTransacao(req: FastifyRequest<RotaEstorno>, reply: FastifyReply) {
  const uid = Number(req.user.sub);
  const chave = `${uid}:ESTORNO:${req.params.id}:${req.headers["idempotency-key"]}`;
  const r = estornar(req.params.id, chave, req.body?.motivo);
  if (!r.repetida) auditar(uid, "ESTORNO", "transacoes", r.transacao.id, req.ip);
  return reply.code(r.repetida ? 200 : 201).send(estornoView(r));
}
