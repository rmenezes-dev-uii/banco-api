import "@fastify/jwt";
import type { PapelUsuario } from "../models/tipos.js";

// Informa ao TypeScript o que vai dentro do token JWT (req.user.sub, req.user.papel)
declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: { sub: string; papel: PapelUsuario };
    user: { sub: string; papel: PapelUsuario };
  }
}

export {};
