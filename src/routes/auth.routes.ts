import type { FastifyInstance } from "fastify";
import * as ctrl from "../controllers/auth.controller.js";

const tags = ["Autenticação"];

export default async function authRoutes(app: FastifyInstance) {
  app.post<ctrl.RotaRegistrar>(
    "/registrar",
    {
      schema: {
        tags,
        summary: "Cadastra um cliente e abre uma conta corrente",
        body: {
          type: "object",
          required: ["nome", "cpf", "email", "senha"],
          additionalProperties: false,
          properties: {
            nome: { type: "string", minLength: 2, maxLength: 100 },
            cpf: { type: "string", pattern: "^[0-9.\\-]{11,14}$" },
            email: { type: "string", format: "email", maxLength: 120 },
            senha: { type: "string", minLength: 8, maxLength: 72 },
          },
        },
      },
    },
    ctrl.registrar,
  );

  app.post<ctrl.RotaLogin>(
    "/login",
    {
      schema: {
        tags,
        summary: "Autentica e devolve o token JWT",
        body: {
          type: "object",
          required: ["email", "senha"],
          additionalProperties: false,
          properties: {
            email: { type: "string", format: "email" },
            senha: { type: "string", minLength: 1, maxLength: 72 },
          },
        },
      },
    },
    ctrl.login,
  );
}
