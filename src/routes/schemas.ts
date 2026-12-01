/** Schemas JSON reutilizados nas rotas (validação de entrada + documentação Swagger). */

export const security = [{ bearerAuth: [] }];

export const paramsId = {
  type: "object",
  required: ["id"],
  properties: { id: { type: "integer", minimum: 1 } },
};

export const headersIdempotencia = {
  type: "object",
  required: ["idempotency-key"],
  properties: { "idempotency-key": { type: "string", minLength: 8, maxLength: 64 } },
};

export const valorCentavos = { type: "integer", minimum: 1, maximum: 100000000 };

export const corpoValor = {
  type: "object",
  required: ["valorCentavos"],
  additionalProperties: false,
  properties: { valorCentavos },
};
