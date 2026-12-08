# Reforça+: API REST

API em **Node.js 22 + Express 5 + Prisma 6 (PostgreSQL)**, com autenticação **JWT** e dois perfis de conta: **tutor voluntário** e **responsável** (família). Todas as respostas são JSON.

- Produção: https://reforcamais-api.onrender.com/api (ver [docs/infraestrutura.md](../docs/infraestrutura.md))
- Local: `http://localhost:3000/api`

## Rodando localmente

Pré-requisitos: Node 22.12+ e um PostgreSQL (o mais simples é via Docker).

```bash
docker run -d --name reforcamais-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=reforcamais -p 5433:5432 postgres:18
cd backend
cp .env.example .env          # ajuste JWT_SECRET (mín. 32 caracteres)
npm install                   # também roda "prisma generate"
npx prisma migrate deploy     # cria as tabelas
npm run dev                   # http://localhost:3000/api/health
```

| Script | O que faz |
|---|---|
| `npm run dev` | API com recarga automática, lendo `.env` |
| `npm start` | API em modo produção (variáveis vindas do ambiente) |
| `npm test` | Testes de integração (`node:test` + supertest) contra o banco de `DATABASE_URL` |
| `npm run lint` | ESLint |

Para rodar os testes localmente: `node --env-file=.env --test`.

## Variáveis de ambiente

| Variável | Obrigatória | Descrição |
|---|---|---|
| `DATABASE_URL` | sim | Connection string do PostgreSQL. No Neon, use a **direta** (não a *pooled*) com `sslmode=require` |
| `JWT_SECRET` | sim | Segredo de assinatura dos tokens, **mínimo 32 caracteres**. A API não sobe sem ele |
| `CORS_ORIGIN` | sim | Origens autorizadas, separadas por vírgula, sem barra final (ex.: `https://reforcamais.vercel.app`) |
| `REGISTER_CODE` | não | Se definido, o cadastro de **tutor** exige esse código de convite (obrigatório em produção). O cadastro de responsável é aberto |
| `REGISTER_LIMIT` | não | Cadastros permitidos por hora por IP (padrão 5) |
| `PORT` | não | Porta HTTP (o Render define automaticamente; padrão 3000) |

## Autenticação e perfis

1. `POST /api/auth/register` ou `POST /api/auth/login` devolvem `{ token, tutor }` (a chave `tutor` é a conta, de qualquer perfil, e traz `perfil`).
2. As demais rotas exigem o cabeçalho `Authorization: Bearer <token>`. O token vale 8 horas e carrega o perfil.
3. As rotas de autenticação têm limite de **10 tentativas com erro a cada 15 minutos por IP**.

| Recurso | Tutor | Responsável |
|---|---|---|
| Alunos | vê os compartilhados (cadastrados por tutores) e os que têm aula com ele; edita só os compartilhados | vê e edita só os próprios |
| Aulas | vê a agenda inteira; cria, altera e cancela as suas | vê só as aulas dos seus alunos |
| Materiais | cria, altera e exclui | só leitura |
| Tutores | lista (id e nome) | `403` |
| Pedidos de aula | vê os abertos (sem nome nem telefone do aluno) e os que aceitou; aceita | cria e cancela os seus; vê o tutor e a aula depois do aceite |

Fluxo do pedido: a família cria o pedido (`ABERTO`); um tutor aceita informando data, modalidade e local, o que cria a aula na agenda (`ACEITO`); se o tutor excluir a aula, o pedido volta a `ABERTO`; a família pode cancelar um pedido aberto ou aceito com aula futura (`CANCELADO`, e a aula é removida). "Realizada" é derivado da data da aula.

## Endpoints

| Método | Rota | Auth | Descrição |
|---|---|---|---|
| GET | `/api/health` | não | Verificação de saúde (usada pelo Render) |
| POST | `/api/auth/register` | não | Cria conta: `{ nome, email, senha (mín. 8), perfil: TUTOR\|RESPONSAVEL (padrão TUTOR), codigo? }`. Responde `201` |
| POST | `/api/auth/login` | não | `{ email, senha }`. Responde `200 { token, tutor }` |
| GET | `/api/tutores` | sim | Lista tutores (sem dados de senha) |
| PUT | `/api/tutores/:id` | sim | Altera o próprio nome: `{ nome }`. Outra conta recebe `403` |
| DELETE | `/api/tutores/:id` | sim | Exclui a própria conta (e as aulas dela); pedidos aceitos pelo tutor voltam ao mural. Outra conta recebe `403` |
| GET | `/api/alunos` | sim | Lista alunos em ordem alfabética |
| POST | `/api/alunos` | sim | `{ nome, serie?, responsavel?, telefoneResponsavel? }`. Responde `201` |
| GET | `/api/alunos/:id` | sim | Detalha um aluno |
| PUT | `/api/alunos/:id` | sim | Atualiza (mesmo corpo do POST) |
| DELETE | `/api/alunos/:id` | sim | Exclui o aluno e as aulas dele. Responde `204` |
| GET | `/api/aulas` | sim | Agenda em ordem de data, com `aluno`, `tutor` e `pedido` (se veio de um pedido). Responsável vê só as dos seus alunos |
| POST | `/api/aulas` | sim | `{ alunoId, disciplina, dataHora (ISO 8601), modalidade: PRESENCIAL\|ONLINE, local? }`. O tutor é quem está logado |
| PUT | `/api/aulas/:id` | sim | Atualiza. Só o tutor da aula; outro tutor recebe `404` |
| DELETE | `/api/aulas/:id` | sim | Cancela. Só o tutor da aula; se veio de um pedido, o pedido reabre |
| GET | `/api/pedidos` | sim | Tutor: pedidos abertos (só `aluno.serie`) e os aceitos por ele. Responsável: os seus, com `aluno`, `tutor` e `aula` |
| POST | `/api/pedidos` | responsável | `{ alunoId, disciplina, descricao?, modalidadeAceita: PRESENCIAL\|ONLINE\|QUALQUER, disponibilidade }`. Responde `201`. `400` se o aluno não tiver telefone; `409` com 5 pedidos abertos |
| POST | `/api/pedidos/:id/aceitar` | tutor | `{ dataHora (futura), modalidade, local? }`. Responde `200` com o pedido e a aula criada. `409` se já foi aceito ou a modalidade não é aceita |
| POST | `/api/pedidos/:id/cancelar` | responsável | Cancela pedido aberto, ou aceito com aula futura (a aula é removida). Responde `200` |
| GET | `/api/materiais` | sim | Lista materiais; filtro opcional `?disciplina=Matemática` |
| POST | `/api/materiais` | sim | `{ titulo, disciplina, link }`. O link precisa ser `http(s)://` |
| GET | `/api/materiais/:id` | sim | Detalha um material |
| PUT | `/api/materiais/:id` | sim | Atualiza (mesmo corpo do POST) |
| DELETE | `/api/materiais/:id` | sim | Exclui. Responde `204` |

### Códigos de resposta

| Código | Quando |
|---|---|
| `400` | Dados inválidos. Corpo: `{ erro, detalhes: [{ campo, mensagem }] }` |
| `401` | Sem token, token inválido/expirado ou credenciais erradas |
| `403` | Ação de outro perfil, conta de outra pessoa ou código de convite inválido |
| `404` | Registro inexistente ou fora do escopo do perfil (aula de outro tutor, aluno de outra família) |
| `409` | E-mail já cadastrado, pedido já aceito ou limite de pedidos abertos |
| `429` | Limite de tentativas de login/cadastro excedido |

### Exemplo com curl

```bash
API=http://localhost:3000/api
TOKEN=$(curl -s -X POST $API/auth/register -H 'Content-Type: application/json' \
  -d '{"nome":"Maria","email":"maria@exemplo.org","senha":"senha-forte-123"}' | node -pe 'JSON.parse(require("fs").readFileSync(0)).token')

curl -s -X POST $API/alunos -H "Authorization: Bearer $TOKEN" -H 'Content-Type: application/json' \
  -d '{"nome":"Ana Souza","serie":"5º ano"}'

curl -s $API/alunos -H "Authorization: Bearer $TOKEN"
```

## Estrutura

```
backend/
├── prisma/
│   ├── schema.prisma        # modelo de dados (Tutor, Aluno, Aula, Material)
│   └── migrations/          # migrations versionadas (aplicadas no start do container)
├── src/
│   ├── server.js            # sobe o servidor HTTP
│   ├── app.js               # Express: CORS, JSON, rotas e tratamento de erros
│   ├── auth.js              # cadastro, login, hash de senha (scrypt) e middleware JWT
│   ├── routes.js            # CRUD, pedidos de aula, escopos por perfil e validação (zod)
│   └── db.js                # Prisma Client
├── test/api.test.js         # testes de integração
├── Dockerfile               # imagem usada no Render
└── .env.example
```

## Observações

- O `package.json` tem `overrides` para `effect` e `deepmerge-ts`. São dependências internas da CLI do Prisma 6 com alertas de segurança, forçadas para versões corrigidas (`npm audit --omit=dev` = 0 vulnerabilidades). Podem ser removidos ao migrar para uma versão do Prisma que já traga essas correções.
- A senha é guardada com `scrypt` (biblioteca padrão do Node) e salt aleatório. O hash nunca é devolvido pela API.
