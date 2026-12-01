import type { FastifyRequest } from "fastify";
import { ErroNegocio } from "../lib/erros.js";

/** Exige token válido E papel ADMIN (senão 403). */
export async function exigirAdmin(req: FastifyRequest) {
  await req.jwtVerify();
  if (req.user.papel !== "ADMIN") {
    throw new ErroNegocio("ACESSO_NEGADO", "Acesso restrito a administradores.");
  }
}
