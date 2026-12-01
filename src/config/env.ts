const producao = process.env.NODE_ENV === "production";

if (producao && !process.env.JWT_SECRET) {
  throw new Error("Defina a variavel JWT_SECRET em producao.");
}

export const config = {
  porta: Number(process.env.PORT ?? 3000),
  // Em desenvolvimento usa um segredo padrao. Em producao, SEMPRE defina JWT_SECRET.
  jwtSecret: process.env.JWT_SECRET ?? "dev-secret-troque-em-producao-0123456789",
  jwtExpiraEm: process.env.JWT_EXPIRA_EM ?? "15m",
};
