[Read in English](README.en.md)

# Reserva de Salas

Sistema web para reservar salas de uma escola. Usuários criam conta, fazem login e reservam salas em horários livres; administradores cadastram e gerenciam as salas. O projeto é dividido em uma **API REST** (Node.js + Express + SQLite) e um **front-end** em React.

<!-- Adicione aqui um print da tela: ![Tela principal](docs/tela.png) -->

## Funcionalidades

- Cadastro e login de usuários, com senha protegida por hash (bcrypt) e sessão por token JWT (validade de 2 horas)
- Dois perfis: **comum** (reserva e cancela as próprias reservas) e **admin** (gerencia salas e cancela qualquer reserva)
- CRUD de salas: número, capacidade, tipo e recursos
- Reservas com validações: início antes do fim, sem datas no passado, sala existente e ativa
- **Detecção de conflito de horário:** a API recusa uma reserva que se sobreponha a outra da mesma sala (reservas encostadas, como 14h–15h e 15h–16h, são permitidas)
- Uma sala com reservas não pode ser excluída
- Filtro de reservas por sala e por data

## Tecnologias

| Camada | Tecnologias |
|---|---|
| API | Node.js, Express |
| Banco de dados | SQLite (`sqlite3`) |
| Autenticação | bcrypt, jsonwebtoken, dotenv |
| Front-end | React, Vite |

## Estrutura do projeto

```
projeto/
├── server.js              # rotas de salas e reservas
├── banco.js               # conexão com o SQLite e criação das tabelas
├── routes/
│   └── auth.js            # /auth/registro e /auth/login
├── middleware/
│   └── auth.js            # autenticar (JWT) e apenasAdmin
├── frontend/              # aplicação React (Vite)
│   └── src/               # App, Login, Cadastro, Salas, Reservas
├── .env.example           # modelo das variáveis de ambiente
└── package.json
```

## Como rodar

**Pré-requisitos:** Node.js 20 ou mais novo.

### 1. API

```bash
npm install
cp .env.example .env       # no Windows: copy .env.example .env
```

Abra o `.env` e troque o valor de `JWT_SECRET`. Para gerar um segredo seguro:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Inicie o servidor:

```bash
node server.js
```

A API sobe em `http://localhost:3000` e cria o arquivo `salas.db` com as tabelas na primeira execução.

### 2. Front-end

Em outro terminal:

```bash
cd frontend
npm install
npm run dev
```

Abra `http://localhost:5173`. O Vite repassa as chamadas `/auth`, `/salas` e `/reservas` para a API na porta 3000 (proxy configurado em `frontend/vite.config.js`).

### 3. Criar o primeiro administrador

Todo cadastro pela API cria um usuário **comum**, de propósito, para que ninguém se promova sozinho. Para criar o primeiro admin:

1. Cadastre-se normalmente pela tela de **Criar conta**.
2. Pare a API e promova a conta no banco (com a CLI do SQLite ou com o DB Browser for SQLite):

   ```sql
   UPDATE usuarios SET perfil = 'admin' WHERE email = 'seu@email.com';
   ```

3. Inicie a API de novo e **faça login outra vez**: o perfil fica gravado dentro do token, então o token antigo continua valendo como "comum".

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `JWT_SECRET` | Segredo usado para assinar os tokens. Use um valor longo e aleatório e nunca o publique. |

## Rotas da API

Todas as rotas, exceto `/auth/*`, exigem o cabeçalho `Authorization: Bearer <token>`.

### Autenticação

| Método | Rota | Descrição | Acesso |
|---|---|---|---|
| POST | `/auth/registro` | Cria um usuário (`nome`, `email`, `senha` com 6+ caracteres) | Público |
| POST | `/auth/login` | Devolve `{ "token": "..." }` | Público |

### Salas

| Método | Rota | Descrição | Acesso |
|---|---|---|---|
| GET | `/salas` | Lista as salas | Logado |
| GET | `/salas/:id` | Consulta uma sala | Logado |
| POST | `/salas` | Cadastra sala (`numero_sala` e `capacidade` obrigatórios; `recursos` e `tipo_sala` opcionais) | Admin |
| PATCH | `/salas/:id` | Atualiza só os campos enviados | Admin |
| DELETE | `/salas/:id` | Exclui (bloqueado se houver reservas) | Admin |

### Reservas

| Método | Rota | Descrição | Acesso |
|---|---|---|---|
| POST | `/reservas` | Cria reserva (`sala_id`, `inicio`, `fim`) | Logado |
| GET | `/reservas` | Lista reservas. Filtros opcionais: `?sala_id=1&data=2026-12-10` | Logado |
| DELETE | `/reservas/:id` | Cancela (só o dono da reserva ou um admin) | Logado |

Exemplo de criação de reserva:

```http
POST /reservas
Authorization: Bearer <token>
Content-Type: application/json

{
  "sala_id": 1,
  "inicio": "2026-12-10T14:00:00",
  "fim": "2026-12-10T15:00:00"
}
```

### Códigos de status usados

| Código | Quando |
|---|---|
| 200 / 201 | Sucesso / recurso criado |
| 400 | Dados inválidos (campo vazio, capacidade negativa, data no passado, início depois do fim) |
| 401 | Sem token, token inválido ou expirado, e-mail ou senha incorretos |
| 403 | Logado, mas sem permissão (rota de admin, ou cancelar reserva de outra pessoa) |
| 404 | Sala ou reserva inexistente |
| 409 | Conflito: número de sala ou e-mail já cadastrado, horário já reservado, sala com reservas |
| 500 | Erro interno |

## Decisões de projeto

- **Hash de senha com bcrypt** e mensagem única "e-mail ou senha inválidos" no login, para não revelar quais e-mails existem.
- **O `usuario_id` da reserva vem do token**, nunca do corpo da requisição, para ninguém reservar em nome de outra pessoa.
- **O perfil nunca vem do corpo do cadastro**, para impedir que alguém se registre como admin.
- **Consultas parametrizadas** (`?`) em todas as queries, contra SQL injection.
- **Datas salvas em UTC** (ISO 8601), o que mantém a comparação de horários correta independentemente do fuso do usuário.
- **Número da sala como texto**, para aceitar códigos como "A-101" ou "Lab 2".
- **Chaves estrangeiras ativadas** (`PRAGMA foreign_keys = ON`), porque o SQLite as desliga por padrão.

## Limitações conhecidas e próximos passos

- [ ] Testes automatizados (Jest + Supertest)
- [ ] Transação na criação de reservas, para evitar que dois pedidos simultâneos passem pela checagem de conflito ao mesmo tempo
- [ ] Edição de salas e gestão de usuários pela interface
- [ ] Visualização das reservas em calendário
- [ ] Deploy (a hospedagem precisa de disco persistente para o `salas.db`)
- [ ] Migração para PostgreSQL

## Autor

**[Seu nome]** · [LinkedIn](https://www.linkedin.com/) · [GitHub](https://github.com/)
