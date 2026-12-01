import type { beneficiarios, contas, lancamentos, transacoes, usuarios } from "./schema.js";

/** Tipos das entidades, derivados do schema (uma única fonte da verdade). */
export type Usuario = typeof usuarios.$inferSelect;
export type Conta = typeof contas.$inferSelect;
export type Transacao = typeof transacoes.$inferSelect;
export type Lancamento = typeof lancamentos.$inferSelect;
export type Beneficiario = typeof beneficiarios.$inferSelect;

export type Natureza = Lancamento["natureza"];
export type TipoTransacao = Transacao["tipo"];
export type PapelUsuario = Usuario["papel"];
