# Arquitetura

A API segue o padrão **MVC** com uma camada de **serviços** para as regras de negócio.
Como é uma API REST, a **View** não é uma tela: é a forma como o JSON de resposta é montado.

## Camadas

| Camada | Pasta | Responsabilidade |
|---|---|---|
| **Routes** | `src/routes` | Declara as rotas, valida a entrada (JSON Schema) e documenta no Swagger. Não contém lógica. |
| **Middlewares** | `src/middlewares` | Autenticação (JWT), exigência de administrador e tratamento padronizado de erros. |
| **Controller** | `src/controllers` | Recebe a requisição, chama o serviço e devolve a resposta (via View). Só faz a ponte HTTP. |
| **Service** | `src/services` | Regras de negócio: partidas dobradas, idempotência, estorno, transações do banco. Não conhece HTTP. |
| **Model** | `src/models` | Entidades e tabelas (`schema.ts`) e tipos derivados. |
| **View** | `src/views` | Monta o JSON de saída. Expõe só os campos permitidos (nunca `senhaHash`, nem a chave de idempotência). |
| **Infra** | `src/db`, `src/config`, `src/lib` | Conexão e migrations do banco, variáveis de ambiente, utilitários (CPF, senha, erros). |

## Caminho de uma requisição

```mermaid
sequenceDiagram
    participant C as Cliente
    participant R as Route (valida)
    participant M as Middleware (JWT)
    participant K as Controller
    participant S as Service (regras)
    participant D as Model / Banco
    participant V as View

    C->>R: POST /contas/2/transferencias
    R->>M: schema OK, verifica token
    M->>K: usuário autenticado
    K->>S: transferir(origem, destino, valor, chave)
    S->>D: transação: transação + 2 lançamentos + 2 saldos
    D-->>S: ok (ou rollback)
    S-->>K: resultado
    K->>V: operacaoView(resultado)
    V-->>C: 201 { transacaoId, saldoCentavos, ... }
```

## Regras que não podem ser quebradas

1. **Controllers não falam com o banco.** Tudo passa pelos serviços.
2. **Serviços não conhecem HTTP** (nada de `req`/`reply`): por isso são testados direto, sem servidor.
3. **Nenhuma rota devolve uma linha do banco crua.** Sempre passa por uma View.
4. **Erros de negócio** são `ErroNegocio` com um código; o middleware `tratar-erros` converte em status HTTP.

## Próxima evolução

Extrair as consultas ao banco de dentro dos serviços para repositórios, o que facilita a
migração para PostgreSQL.
