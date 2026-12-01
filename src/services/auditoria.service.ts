import { db } from "../db/index.js";
import { auditLogs } from "../models/schema.js";

export function auditar(
  usuarioId: number | null,
  acao: string,
  entidade?: string,
  entidadeId?: number,
  ip?: string,
) {
  db.insert(auditLogs).values({ usuarioId, acao, entidade, entidadeId, ip }).run();
}
