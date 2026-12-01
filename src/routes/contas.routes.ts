import type { FastifyInstance } from "fastify";
import * as ctrl from "../controllers/contas.controller.js";
import { autenticar } from "../middlewares/autenticar.js";
import { corpoValor, headersIdempotencia, paramsId, security, valorCentavos } from "./schemas.js";

const tags = ["Contas"];
const dataIso = { type: "string", pattern: "^\\d{4}-\\d{2}-\\d{2}$", description: "AAAA-MM-DD" };

export default async function contasRoutes(app: FastifyInstance) {
  // Todas as rotas deste arquivo exigem token JWT válido
  app.addHook("onRequest", autenticar);

  app.get(
    "/contas",
    { schema: { tags, security, summary: "Lista as contas do usuário logado" } },
    ctrl.listar,
  );

  app.get<ctrl.RotaConta>(
    "/contas/:id/saldo",
    { schema: { tags, security, summary: "Consulta o saldo", params: paramsId } },
    ctrl.consultarSaldo,
  );

  app.get<ctrl.RotaExtrato>(
    "/contas/:id/extrato",
    {
      schema: {
        tags,
        security,
        summary: "Extrato paginado (mais recentes primeiro)",
        params: paramsId,
        querystring: {
          type: "object",
          properties: {
            de: dataIso,
            ate: dataIso,
            pagina: { type: "integer", minimum: 1, default: 1 },
            limite: { type: "integer", minimum: 1, maximum: 100, default: 20 },
          },
        },
      },
    },
    ctrl.consultarExtrato,
  );

  app.post<ctrl.RotaValor>(
    "/contas/:id/depositos",
    {
      schema: {
        tags,
        security,
        summary: "Deposita na própria conta (demonstração)",
        params: paramsId,
        headers: headersIdempotencia,
        body: corpoValor,
      },
    },
    ctrl.depositar,
  );

  app.post<ctrl.RotaValor>(
    "/contas/:id/saques",
    {
      schema: {
        tags,
        security,
        summary: "Saca da própria conta",
        params: paramsId,
        headers: headersIdempotencia,
        body: corpoValor,
      },
    },
    ctrl.sacar,
  );

  app.post<ctrl.RotaTransferencia>(
    "/contas/:id/transferencias",
    {
      schema: {
        tags,
        security,
        summary: "Transfere para um beneficiário ou para agência + conta (atômica e idempotente)",
        params: paramsId,
        headers: headersIdempotencia,
        body: {
          type: "object",
          required: ["valorCentavos"],
          additionalProperties: false,
          properties: {
            beneficiarioId: { type: "integer", minimum: 1 },
            destinoAgencia: { type: "string", minLength: 1, maxLength: 10 },
            destinoNumero: { type: "string", minLength: 1, maxLength: 20 },
            valorCentavos,
            descricao: { type: "string", maxLength: 140 },
          },
          anyOf: [
            { type: "object", required: ["beneficiarioId"] },
            { type: "object", required: ["destinoAgencia", "destinoNumero"] },
          ],
        },
      },
    },
    ctrl.transferir,
  );
}
