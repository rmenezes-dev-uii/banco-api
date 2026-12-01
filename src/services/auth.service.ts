import { eq, or, sql } from "drizzle-orm";
import { db } from "../db/index.js";
import { contas, tiposContas, usuarios } from "../models/schema.js";
import { cpfValido } from "../lib/cpf.js";
import { ErroNegocio } from "../lib/erros.js";
import { hashSenha, verificarSenha } from "../lib/senha.js";

// Hash falso para gastar o mesmo tempo quando o e-mail não existe (evita revelar quais e-mails são cadastrados)
const HASH_FALSO = hashSenha("senha-falsa-para-igualar-tempo");

export function registrarCliente(dados: {
  nome: string;
  cpf: string;
  email: string;
  senha: string;
}) {
  const cpf = dados.cpf.replace(/\D/g, "");
  if (!cpfValido(cpf)) throw new ErroNegocio("CPF_INVALIDO", "CPF inválido.");
  const email = dados.email.trim().toLowerCase();

  return db.transaction(
    (tx) => {
      const existente = tx
        .select({ id: usuarios.id })
        .from(usuarios)
        .where(or(eq(usuarios.cpf, cpf), eq(usuarios.email, email)))
        .get();
      if (existente) {
        throw new ErroNegocio("USUARIO_JA_EXISTE", "CPF ou e-mail já cadastrado.");
      }

      const tipo = tx.select().from(tiposContas).where(eq(tiposContas.nome, "CORRENTE")).get();
      if (!tipo) {
        throw new ErroNegocio("CONFIGURACAO_AUSENTE", "Tipo de conta CORRENTE não cadastrado (rode o seed).");
      }

      const usuario = tx
        .insert(usuarios)
        .values({ nome: dados.nome.trim(), cpf, email, senhaHash: hashSenha(dados.senha) })
        .returning()
        .get();

      // Número da conta sequencial simples (didático): 000004-4
      const ultimo = tx
        .select({ max: sql<number>`coalesce(max(${contas.id}), 0)` })
        .from(contas)
        .get();
      const n = (ultimo?.max ?? 0) + 1;

      const conta = tx
        .insert(contas)
        .values({
          usuarioId: usuario.id,
          tipoContaId: tipo.id,
          agencia: "0001",
          numero: `${String(n).padStart(6, "0")}-${n % 10}`,
        })
        .returning()
        .get();

      return {
        usuario: { id: usuario.id, nome: usuario.nome, email: usuario.email },
        conta: { id: conta.id, agencia: conta.agencia, numero: conta.numero },
      };
    },
    { behavior: "immediate" },
  );
}

export function autenticar(email: string, senha: string) {
  const usuario = db
    .select()
    .from(usuarios)
    .where(eq(usuarios.email, email.trim().toLowerCase()))
    .get();

  const senhaOk = verificarSenha(senha, usuario?.senhaHash ?? HASH_FALSO);
  if (!usuario || !senhaOk) {
    throw new ErroNegocio("CREDENCIAIS_INVALIDAS", "E-mail ou senha inválidos.");
  }
  return usuario;
}
