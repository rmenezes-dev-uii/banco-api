import Fastify from "fastify";
import jwt from "@fastify/jwt";
import swagger from "@fastify/swagger";
import swaggerUi from "@fastify/swagger-ui";
import { config } from "./config/env.js";
import { tratarErros } from "./middlewares/tratar-erros.js";
import adminRoutes from "./routes/admin.routes.js";
import authRoutes from "./routes/auth.routes.js";
import beneficiariosRoutes from "./routes/beneficiarios.routes.js";
import contasRoutes from "./routes/contas.routes.js";

export async function buildApp() {
  const app = Fastify({ logger: { level: "warn" } });

  // Documentação (Swagger / OpenAPI)
  await app.register(swagger, {
    openapi: {
      info: {
        title: "Banco API",
        description:
          "Sistema bancário com partidas dobradas. Valores em centavos. " +
          "Faça login em /auth/login, clique em Authorize e cole o token.",
        version: "0.1.0",
      },
      components: {
        securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      },
    },
  });
  await app.register(swaggerUi, { routePrefix: "/docs", uiConfig: { persistAuthorization: true } });

  // Autenticação e tratamento de erros
  await app.register(jwt, { secret: config.jwtSecret, sign: { expiresIn: config.jwtExpiraEm } });
  app.setErrorHandler(tratarErros);

  // Rotas
  app.get("/saude", { schema: { tags: ["Sistema"], summary: "Verifica se a API está no ar" } }, async () => ({
    status: "ok",
  }));
  await app.register(authRoutes, { prefix: "/auth" });
  await app.register(contasRoutes);
  await app.register(beneficiariosRoutes, { prefix: "/beneficiarios" });
  await app.register(adminRoutes, { prefix: "/admin" });

  return app;
}
