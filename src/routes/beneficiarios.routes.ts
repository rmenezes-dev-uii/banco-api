import type { FastifyInstance } from "fastify";
import * as ctrl from "../controllers/beneficiarios.controller.js";
import { autenticar } from "../middlewares/autenticar.js";
import { paramsId, security } from "./schemas.js";

const tags = ["Beneficiários"];

export default async function beneficiariosRoutes(app: FastifyInstance) {
  app.addHook("onRequest", autenticar);

  app.get(
    "/",
    { schema: { tags, security, summary: "Lista os beneficiários do usuário logado" } },
    ctrl.listar,
  );

  app.post<ctrl.RotaCriarBeneficiario>(
    "/",
    {
      schema: {
        tags,
        security,
        summary: "Cadastra um beneficiário (o nome vem do titular da conta)",
        body: {
          type: "object",
          required: ["agencia", "numeroConta"],
          additionalProperties: false,
          properties: {
            agencia: { type: "string", minLength: 1, maxLength: 10 },
            numeroConta: { type: "string", minLength: 1, maxLength: 20 },
            apelido: { type: "string", minLength: 1, maxLength: 40 },
          },
        },
      },
    },
    ctrl.criar,
  );

  app.delete<ctrl.RotaBeneficiario>(
    "/:id",
    { schema: { tags, security, summary: "Remove um beneficiário", params: paramsId } },
    ctrl.remover,
  );
}
