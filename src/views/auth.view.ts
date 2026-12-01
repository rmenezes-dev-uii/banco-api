export const registroView = (r: {
  usuario: { id: number; nome: string; email: string };
  conta: { id: number; agencia: string; numero: string };
}) => ({
  usuario: { id: r.usuario.id, nome: r.usuario.nome, email: r.usuario.email },
  conta: { id: r.conta.id, agencia: r.conta.agencia, numero: r.conta.numero },
});

export const tokenView = (token: string, expiraEm: string) => ({
  token,
  tipo: "Bearer",
  expiraEm,
});
