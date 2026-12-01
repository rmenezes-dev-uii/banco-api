import type { FastifyRequest } from "fastify";

/** Exige um token JWT válido. Se não houver, o Fastify responde 401. */
export async function autenticar(req: FastifyRequest) {
  await req.jwtVerify();
}
