import type { FastifyReply, FastifyRequest } from "fastify";
import { auditar } from "../services/auditoria.service.js";
import {
  criarBeneficiario,
  listarBeneficiarios,
  removerBeneficiario,
} from "../services/beneficiarios.service.js";
import { beneficiarioView } from "../views/beneficiario.view.js";

export type RotaCriarBeneficiario = {
  Body: { agencia: string; numeroConta: string; apelido?: string };
};
export type RotaBeneficiario = { Params: { id: number } };

const usuarioLogado = (req: FastifyRequest) => Number(req.user.sub);

export async function listar(req: FastifyRequest) {
  return listarBeneficiarios(usuarioLogado(req)).map(beneficiarioView);
}

export async function criar(req: FastifyRequest<RotaCriarBeneficiario>, reply: FastifyReply) {
  const uid = usuarioLogado(req);
  const b = criarBeneficiario(uid, req.body);
  auditar(uid, "BENEFICIARIO_CRIADO", "beneficiarios", b.id, req.ip);
  return reply.code(201).send(beneficiarioView(b));
}

export async function remover(req: FastifyRequest<RotaBeneficiario>, reply: FastifyReply) {
  const uid = usuarioLogado(req);
  removerBeneficiario(uid, req.params.id);
  auditar(uid, "BENEFICIARIO_REMOVIDO", "beneficiarios", req.params.id, req.ip);
  return reply.code(204).send();
}
