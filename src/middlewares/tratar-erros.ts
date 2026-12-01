import type { FastifyError, FastifyReply, FastifyRequest } from "fastify";
import { ErroNegocio, STATUS_HTTP } from "../lib/erros.js";

/** Converte qualquer erro em uma resposta JSON padronizada: { erro, mensagem }. */
export function tratarErros(erro: FastifyError, req: FastifyRequest, reply: FastifyReply) {
  if (erro instanceof ErroNegocio) {
    return reply.code(STATUS_HTTP[erro.codigo]).send({ erro: erro.codigo, mensagem: erro.message });
  }

  const e = erro as { statusCode?: number; message: string; validation?: unknown };

  if (e.validation) {
    return reply.code(400).send({ erro: "REQUISICAO_INVALIDA", mensagem: e.message });
  }
  if (e.statusCode === 401) {
    return reply.code(401).send({ erro: "NAO_AUTENTICADO", mensagem: "Token ausente, inválido ou expirado." });
  }
  if (e.statusCode && e.statusCode < 500) {
    return reply.code(e.statusCode).send({ erro: "REQUISICAO_INVALIDA", mensagem: e.message });
  }

  req.log.error(erro);
  return reply.code(500).send({ erro: "ERRO_INTERNO", mensagem: "Erro interno do servidor." });
}
