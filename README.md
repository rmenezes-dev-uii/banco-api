# Banco API

Sistema bancário com **partidas dobradas** (double-entry bookkeeping), feito com
Node.js, TypeScript, Drizzle ORM e SQLite.

## Como rodar no Windows

1. Instale o [Node.js LTS](https://nodejs.org) (uma vez só).
2. Extraia a pasta e dê dois cliques em **INICIAR.bat**.

Ele instala as dependências, cria o banco (`banco.db`), carrega os dados de exemplo e **inicia a API**.

Depois abra **http://localhost:3000/docs** (Swagger) para testar.

- **VER-BANCO.bat**: abre o Drizzle Studio para ver as tabelas no navegador.
- **RESETAR.bat**: apaga o banco e recomeça do zero.

## Como rodar manualmente

```bash
npm install drizzle-orm better-sqlite3
npm install -D drizzle-kit tsx typescript @types/node @types/better-sqlite3

npm run db:generate   # gera a migration a partir do schema
npm run db:migrate    # cria o banco (banco.db)
npm run db:seed       # dados de exemplo + demonstração
```

Para rodar o seed de novo, apague o arquivo `banco.db` antes.

## Testes automatizados

Dê dois cliques em **TESTAR.bat** (ou `npm test`). Usam Vitest e um banco SQLite **em memória**,
sem tocar no `banco.db`. Cobrem:

- Partidas dobradas: toda operação fecha em zero e o saldo bate com a soma dos lançamentos.
- Atomicidade: falha no meio da transferência desfaz tudo (rollback).
- Idempotência: a mesma chave nunca executa duas vezes (e não colide entre usuários).
- Estorno: inverte lançamentos sem apagar nada, não duplica e recusa se o dinheiro já foi gasto.
- Restrições do banco (CHECK) como segunda linha de defesa.
- Simulação aleatória de 400 operações verificando as invariantes.
- API: autenticação, isolamento entre clientes, beneficiários, rotas de administrador e paginação.

## Testando a API (Swagger)

1. Em `POST /auth/login`, use `joao@exemplo.com` / `senha123` (cliente do seed).
2. Copie o `token`, clique em **Authorize** (cadeado) e cole.
3. `GET /contas` mostra suas contas. Use o `id` nas demais rotas.
4. As rotas `POST` de movimentação exigem o header **Idempotency-Key** (qualquer texto com 8+ caracteres).
   Repita a mesma chave e veja `repetida: true` — nada é executado duas vezes.
5. Para transferir, o destino é `agencia` + `numero`. Seed: Maria = agência `0001`, conta `000002-2`.

**Estorno (admin):** faça login com `admin@exemplo.com` / `admin12345` (criado pelo INICIAR.bat),
autorize o token e use `POST /admin/transacoes/{id}/estorno` com um `Idempotency-Key`.
O `transacaoId` aparece no extrato do cliente. Se o dinheiro já tiver sido gasto pelo destinatário,
o estorno é recusado (`SALDO_INSUFICIENTE`).

Valores sempre em **centavos** (`50000` = R$ 500,00).

| Método | Rota | Descrição |
|---|---|---|
| POST | /auth/registrar | Cadastra cliente e abre conta corrente |
| POST | /auth/login | Devolve o token JWT |
| GET | /contas | Contas do usuário logado |
| GET | /contas/:id/saldo | Saldo |
| GET | /contas/:id/extrato | Extrato paginado (`de`, `ate`, `pagina`, `limite`) |
| POST | /contas/:id/depositos | Depósito (demonstração) |
| POST | /contas/:id/saques | Saque |
| POST | /contas/:id/transferencias | Transferência (por `beneficiarioId` ou agência + conta) |
| GET | /beneficiarios | Lista beneficiários |
| POST | /beneficiarios | Cadastra beneficiário (nome vem do titular da conta) |
| DELETE | /beneficiarios/:id | Remove beneficiário |
| GET | /admin/transacoes/:id | **Admin**: detalha transação e lançamentos |
| POST | /admin/transacoes/:id/estorno | **Admin**: estorna transação (lançamentos invertidos) |

## Decisões de projeto

- Valores em **centavos** (inteiro), nunca float.
- **Lançamentos imutáveis**: erros se corrigem com estorno.
- Cada transação soma zero: débitos = créditos. Depósitos e saques usam a conta interna "Caixa".
- Transferência atômica: transação + lançamentos + saldos em uma única transação do banco.
- **Idempotência** via `chave_idempotencia` única.
- **Concorrência otimista** via coluna `versao` nas contas.
- Cartões guardam só os últimos 4 dígitos.
- **Estorno** não apaga nada: cria uma transação nova com lançamentos invertidos e marca a original como `ESTORNADA`.
- Beneficiário: o nome é copiado do titular da conta, nunca digitado pelo cliente.

## Estrutura (MVC)

```
src/
  routes/        rotas + validação (JSON Schema) + Swagger
  middlewares/   autenticação JWT, exigir admin, tratamento de erros
  controllers/   ponte HTTP: recebe, chama o serviço, responde
  services/      regras de negócio (partidas dobradas, idempotência, estorno)
  models/        tabelas (schema.ts) e tipos das entidades
  views/         formato do JSON de resposta
  db/            conexão, migrations, seed
  config/        variáveis de ambiente
  lib/           utilitários (CPF, senha, erros, dinheiro)
  app.ts         monta o Fastify
  server.ts      inicializa o servidor
tests/           testes automatizados (Vitest)
docs/            documentação (ARQUITETURA.md)
```

Detalhes e diagrama do fluxo de uma requisição em [docs/ARQUITETURA.md](docs/ARQUITETURA.md).
