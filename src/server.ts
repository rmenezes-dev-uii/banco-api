import { buildApp } from "./app.js";
import { config } from "./config/env.js";

const app = await buildApp();

try {
  await app.listen({ port: config.porta, host: "127.0.0.1" });
  console.log(`\nAPI rodando em http://localhost:${config.porta}`);
  console.log(`Documentacao (Swagger): http://localhost:${config.porta}/docs`);
  console.log("Para encerrar, feche esta janela ou pressione Ctrl+C.\n");
} catch (erro) {
  console.error("Nao foi possivel iniciar a API:", erro);
  process.exit(1);
}
