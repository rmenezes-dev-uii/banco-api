import type { FastifyReply, FastifyRequest } from "fastify";
import { config } from "../config/env.js";
import { ErroNegocio } from "../lib/erros.js";
import { auditar } from "../services/auditoria.service.js";
import { autenticar, registrarCliente } from "../services/auth.service.js";
import { registroView, tokenView } from "../views/auth.view.js";

export type RotaRegistrar = { Body: { nome: string; cpf: string; email: string; senha: string } };
export type RotaLogin = { Body: { email: string; senha: string } };

export async function registrar(req: FastifyRequest<RotaRegistrar>, reply: FastifyReply) {
  const resultado = registrarCliente(req.body);
  auditar(resultado.usuario.id, "REGISTRO", "usuarios", resultado.usuario.id, req.ip);
  return reply.code(201).send(registroView(resultado));
}

export async function login(req: FastifyRequest<RotaLogin>) {
  try {
    const usuario = autenticar(req.body.email, req.body.senha);
    auditar(usuario.id, "LOGIN", "usuarios", usuario.id, req.ip);
    const token = req.server.jwt.sign({ sub: String(usuario.id), papel: usuario.papel });
    return tokenView(token, config.jwtExpiraEm);
  } catch (erro) {
    if (erro instanceof ErroNegocio) auditar(null, "LOGIN_FALHA", "usuarios", undefined, req.ip);
    throw erro;
  }
}
