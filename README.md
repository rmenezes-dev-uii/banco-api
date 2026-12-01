# 🏦 Banco API

### Sistema bancário desenvolvido com foco em engenharia de software, integridade financeira e arquitetura backend.






\


---

## 📌 Sobre o projeto

O **Banco API** é uma aplicação backend que simula operações e processos fundamentais de um sistema bancário.

Desenvolvido com Node.js, TypeScript, Fastify, Drizzle ORM e SQLite, o projeto aplica conceitos de engenharia de software voltados à integridade dos dados, segurança, organização arquitetural e confiabilidade das operações financeiras.

A aplicação utiliza o conceito de **partidas dobradas (Double-Entry Bookkeeping)**, garantindo que cada operação financeira mantenha o equilíbrio entre débitos e créditos.

### 🎯 Objetivo

Construir uma API financeira que demonstre a aplicação prática de regras de negócio, arquitetura backend, persistência relacional, autenticação, transações atômicas e testes automatizados.

---

## ⚙️ Tecnologias utilizadas

| Tecnologia     | Aplicação                       |
| -------------- | ------------------------------- |
| Node.js        | Ambiente de execução            |
| TypeScript     | Tipagem estática                |
| Fastify        | Framework backend               |
| Drizzle ORM    | Gerenciamento do banco de dados |
| SQLite         | Banco de dados relacional       |
| Vitest         | Testes automatizados            |
| JWT            | Autenticação                    |
| Swagger        | Documentação e testes da API    |
| GitHub Actions | Integração contínua             |

---

## 🚀 Funcionalidades

### Gestão bancária

- Cadastro de clientes.
- Abertura de contas correntes.
- Consulta de contas e saldos.
- Consulta de extratos paginados.
- Cadastro e gerenciamento de beneficiários.

### Operações financeiras

- Depósitos.
- Saques.
- Transferências entre contas.
- Estorno administrativo de transações.

### Segurança e integridade

- Autenticação com JWT.
- Controle de acesso administrativo.
- Isolamento de dados entre clientes.
- Idempotência nas operações financeiras.
- Transações atômicas com rollback.
- Controle otimista de concorrência.
- Lançamentos financeiros imutáveis.

---

## 🧠 Engenharia financeira

Um dos principais diferenciais do projeto é a implementação de regras inspiradas em sistemas financeiros reais.

### Partidas dobradas

Cada operação financeira gera lançamentos de débito e crédito, garantindo que a soma dos lançamentos seja igual a zero.

### Atomicidade

Transferências são executadas em uma única transação do banco de dados. Se alguma etapa falhar, toda a operação é revertida.

### Idempotência

As operações utilizam chaves de idempotência para impedir que uma mesma solicitação seja executada duas vezes.

### Estornos

Os estornos não apagam registros anteriores. O sistema cria novos lançamentos invertidos e preserva o histórico financeiro.

### Concorrência

O controle otimista utiliza uma coluna de versão nas contas para ajudar a evitar atualizações conflitantes.

### Valores monetários

Os valores são armazenados em centavos, utilizando números inteiros para evitar problemas de precisão com ponto flutuante.

---

## 🏗️ Arquitetura do projeto

A aplicação utiliza uma organização baseada em MVC, com separação entre rotas, controllers, services, models e views.

```text
banco-api/
│
├── .github/
│   └── workflows/
│       └── ci.yml
│
├── docs/
│   └── ARQUITETURA.md
│
├── drizzle/
│   ├── meta/
│   └── migrations
│
├── src/
│   ├── config/
│   ├── controllers/
│   ├── db/
│   ├── lib/
│   ├── middlewares/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── types/
│   ├── views/
│   ├── app.ts
│   └── server.ts
│
├── tests/
│
├── package.json
├── drizzle.config.ts
├── tsconfig.json
└── vitest.config.ts
```

Para conhecer os detalhes da arquitetura e o fluxo das requisições, consulte:

[`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

---

## 💻 Como executar no Windows

### Requisitos

- Node.js LTS.
- npm.

### Inicialização rápida

1. Baixe ou clone o repositório.
2. Entre na pasta `banco-api`.
3. Execute o arquivo `INICIAR.bat`.

O script realiza a preparação do ambiente, cria o banco de dados, carrega os dados de demonstração e inicia a API.

### Acessar a documentação

Com a API em execução, acesse:

[http://localhost:3000/docs](http://localhost:3000/docs)

A interface Swagger permite visualizar e testar os endpoints.

### Scripts disponíveis

| Arquivo         | Função                    |
| --------------- | ------------------------- |
| `INICIAR.bat`   | Inicializa a aplicação    |
| `TESTAR.bat`    | Executa os testes         |
| `VER-BANCO.bat` | Abre o Drizzle Studio     |
| `RESETAR.bat`   | Reinicia o banco de dados |

---

## 🧪 Testes automatizados

O projeto utiliza **Vitest** para validar as regras de negócio e o comportamento da API.

Para executar:

```bash
npm test
```

Os testes contemplam:

- Equilíbrio das partidas dobradas.
- Atomicidade das transferências.
- Rollback em caso de falha.
- Idempotência das operações.
- Estornos e preservação dos lançamentos.
- Restrições de integridade do banco.
- Simulação de 400 operações financeiras.
- Autenticação e isolamento entre clientes.
- Rotas administrativas e paginação.

Os testes utilizam SQLite em memória, sem alterar o banco de dados principal.

---

## 🔐 Demonstração da API

Após iniciar a aplicação, utilize o Swagger:

[http://localhost:3000/docs](http://localhost:3000/docs)

### Cliente de demonstração

```text
E-mail: joao@exemplo.com
Senha: senha123
```

### Administrador de demonstração

```text
E-mail: admin@exemplo.com
Senha: admin12345
```

As credenciais acima são exclusivas para demonstração em ambiente local.

### Autenticação

1. Execute `POST /auth/login`.
2. Informe as credenciais.
3. Copie o token JWT retornado.
4. Clique em **Authorize** no Swagger.
5. Informe o token para acessar as rotas protegidas.

---

## 📡 Principais endpoints

| Método | Endpoint                        | Descrição                               |
| ------ | ------------------------------- | --------------------------------------- |
| POST   | `/auth/registrar`               | Cadastro de cliente e abertura de conta |
| POST   | `/auth/login`                   | Autenticação                            |
| GET    | `/contas`                       | Lista contas do cliente                 |
| GET    | `/contas/:id/saldo`             | Consulta saldo                          |
| GET    | `/contas/:id/extrato`           | Consulta extrato                        |
| POST   | `/contas/:id/depositos`         | Realiza depósito                        |
| POST   | `/contas/:id/saques`            | Realiza saque                           |
| POST   | `/contas/:id/transferencias`    | Realiza transferência                   |
| GET    | `/beneficiarios`                | Lista beneficiários                     |
| POST   | `/beneficiarios`                | Cadastra beneficiário                   |
| DELETE | `/beneficiarios/:id`            | Remove beneficiário                     |
| GET    | `/admin/transacoes/:id`         | Consulta transação administrativa       |
| POST   | `/admin/transacoes/:id/estorno` | Realiza estorno administrativo          |

As operações de movimentação exigem o cabeçalho `Idempotency-Key`, com pelo menos oito caracteres.

---

## 🔍 Decisões técnicas

Algumas decisões adotadas durante o desenvolvimento:

- Valores monetários representados em centavos.
- Lançamentos financeiros imutáveis.
- Transferências realizadas atomicamente.
- Idempotência com chave única.
- Controle otimista de concorrência.
- Restrições de integridade diretamente no banco.
- Separação entre regras de negócio e camada HTTP.
- Testes automatizados para validar invariantes financeiras.

---

## 🔄 Integração contínua

O projeto utiliza GitHub Actions para automatizar a validação do código.

A cada atualização do repositório, o workflow executa:

1. Checkout do código.
2. Configuração do Node.js.
3. Instalação das dependências.
4. Geração do banco de dados.
5. Execução dos testes automatizados.

**Status da integração contínua:**



---

## 👨‍💻 Desenvolvedor

**Ronaldo Menezes**

Desenvolvedor com foco em backend, construção de sistemas, APIs, arquitetura de software e soluções tecnológicas.

GitHub: [@rmenezes-dev-uii](https://github.com/rmenezes-dev-uii)

---

<p align="center">Desenvolvido com dedicação e foco em engenharia de software.</p>
