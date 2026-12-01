import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    // Banco SQLite EM MEMÓRIA: os testes nunca tocam no seu banco.db
    env: { DB_FILE: ":memory:", NODE_ENV: "test" },
    testTimeout: 20000,
    hookTimeout: 20000,
  },
});
