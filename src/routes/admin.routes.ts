import type { FastifyInstance } from "fastify";
import * as ctrl from "../controllers/admin.controller.js";
import { exigirAdmin } from "../middlewares/exigir-admin.js";
import { headersIdempotencia, paramsId, security } from "./schemas.js";

const tags = ["Administração"];

export default async function adminRoutes(app: FastifyInstance) {
  // Somente administradores
  app.addHook("onRequest", exigirAdmin);

  app.get<ctrl.RotaTransacao>(
    "/transacoes/:id",
    { schema: { tags, security, summary: "Detalha uma transação e seus lançamentos", params: paramsId } },
    ctrl.detalhar,
  );

  app.post<ctrl.RotaEstorno>(
    "/transacoes/:id/estorno",
    {
      schema: {
        tags,
        security,
        summary: "Estorna uma transação (cria lançamentos invertidos; nada é apagado)",
        params: paramsId,
        headers: headersIdempotencia,
        body: {
          type: "object",
          additionalProperties: false,
          properties: { motivo: { type: "string", minLength: 1, maxLength: 140 } },
        },
      },
    },
    ctrl.estornarTransacao,
  );
}
