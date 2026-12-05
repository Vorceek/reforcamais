# Infraestrutura de Deploy / Publicação - Reforça+

## Escolha
Arquitetura **cloud, serverless/PaaS, custo zero**, composta por três serviços gerenciados:

| Componente | Serviço | Plano | Função |
|---|---|---|---|
| Frontend PWA | **Vercel** | Hobby (gratuito) | Hospedagem estática com CDN global, HTTPS automático, preview por PR |
| API REST | **Render** | Web Service Free | Container Docker Node.js, deploy automático a partir do GitHub |
| Banco de dados | **Neon** | Free | PostgreSQL serverless, 0,5 GB, branching de banco |

Serviços de apoio: GitHub (código, CI/CD com Actions). Previstos como evolução: Firebase Cloud Messaging (push), Sentry e UptimeRobot (monitoramento), todos com plano gratuito.

## Justificativa

### 1. Custo zero e sustentabilidade do projeto extensionista
O projeto atende uma comunidade sem orçamento para infraestrutura. Todos os serviços escolhidos têm planos gratuitos permanentes (não apenas créditos temporários), o que permite que a solução continue no ar após o encerramento da disciplina, sem depender de cartão de crédito ou renovação de créditos.

### 2. HTTPS obrigatório para PWA
Service workers, instalação na tela inicial e notificações push **só funcionam sobre HTTPS**. Vercel e Render fornecem certificados TLS automáticos (Let's Encrypt), sem configuração manual - em um VPS self-host isso exigiria gerenciar Nginx, Certbot e renovação.

### 3. Aderência ao DevOps
Os três serviços integram-se nativamente ao GitHub: cada `push` na branch `main` gera deploy automático, e cada Pull Request gera um ambiente de *preview* isolado na Vercel. O Neon permite criar *branches* de banco para testes, alinhado ao pipeline de CI/CD modelado no diagrama DevOps.

### 4. Baixa carga operacional para uma equipe pequena
Não há servidor para atualizar, firewall para configurar nem backups manuais: o provedor cuida de SO, patches, escalabilidade e disponibilidade. Isso libera a equipe para focar no produto e na comunidade.

## Comparação com alternativas

| Alternativa | Por que não foi escolhida |
|---|---|
| **AWS / Azure / GCP (free tier)** | Free tier expira em 12 meses ou depende de créditos estudantis; exige cartão de crédito; curva de aprendizado (IAM, VPC, EC2) desproporcional ao tamanho do projeto; risco de cobranças inesperadas. |
| **Self-host (VPS DigitalOcean/Hetzner ou servidor da instituição)** | Custo mensal recorrente (VPS) ou dependência de aprovação/manutenção do setor de TI (servidor institucional); toda a operação (SO, TLS, backup, monitoramento) fica com a equipe; menor disponibilidade. |
| **Firebase (Hosting + Firestore + Functions)** | Banco NoSQL menos adequado ao modelo relacional (alunos, tutores, aulas, frequências); *lock-in* forte com o Google; Functions exige plano Blaze (pago) para chamadas externas. |
| **Heroku** | Plano gratuito foi descontinuado em 2022. |
| **Supabase (Postgres + Auth)** | Alternativa válida e equivalente ao Neon; Neon foi preferido por ser exclusivamente PostgreSQL, sem projetos pausados após 1 semana de inatividade no plano free, e por oferecer branching de banco. Pode ser substituído sem alterar a arquitetura. |

## Limitações conhecidas e mitigações
- **Render Free "dorme" após 15 min sem tráfego** (cold start ~30 s). Mitigação implementada: o PWA mostra o aviso "servidor acordando" e usa o cache offline (NetworkFirst com timeout de 5 s), mantendo a interface utilizável com a API lenta. Evolução: ping periódico via UptimeRobot.
- **Neon Free: 0,5 GB.** Suficiente para milhares de registros textuais; materiais pesados (PDF/vídeo) ficam em links externos ou Cloudinary (free).
- **Portabilidade:** a API é empacotada em Docker e o banco é PostgreSQL padrão, permitindo migrar para VPS ou outra cloud sem reescrita.

## Configuração da infraestrutura (Entrega 2)

Esta seção descreve como cada serviço foi configurado para publicar o Reforça+. Os valores secretos (senhas, tokens) **não** ficam no repositório: são cadastrados direto no painel de cada serviço.

### Visão geral

```
                    HTTPS                                  HTTPS / JSON + JWT
 Celular/PC  ───────────────▶  Vercel (CDN)            ─────────────────────▶  Render (Docker)
 (PWA instalado)               frontend/dist                                    API Express + Prisma
 Service Worker                manifest + sw.js                                        │
 (cache offline)                                                                       │ TLS (sslmode=require)
                                                                                       ▼
                                                                                Neon (PostgreSQL 18)

 GitHub (main) ──push──▶ GitHub Actions (CI: lint, testes, build, audit, docker build)
               └──────▶ Vercel e Render fazem deploy automático da branch main
```

### URLs de produção

| Componente | URL |
|---|---|
| Aplicação (PWA) | https://reforcamais-eta.vercel.app |
| API | https://reforcamais-api.onrender.com/api |
| Health check | https://reforcamais-api.onrender.com/api/health |
| Repositório | https://github.com/Vorceek/reforcamais |

### 1. Banco de dados: Neon (PostgreSQL)

| Configuração | Valor |
|---|---|
| Plano | Free (0,5 GB) |
| Projeto / banco | `my-first-project` (ID `wild-mode-64840929`) / `neondb`, branch `production` |
| Versão | PostgreSQL 18 (a mesma usada no CI e no ambiente local) |
| Região | AWS `us-east-1` (mesma região do Render, para menor latência) |
| Conexão | O Neon fornece duas strings: `DATABASE_URL` (com pooler) e `DATABASE_URL_UNPOOLED` (direta). No Render, a variável `DATABASE_URL` recebe o valor da **direta**, com `sslmode=require` |

Por que a string direta: o `prisma migrate deploy` usa *advisory locks*, que não funcionam através do PgBouncer (pooler). Com o volume de acessos do projeto, a conexão direta é suficiente.

O projeto foi vinculado ao repositório com o Neon CLI (`neon init`), que grava as credenciais no `backend/.env` local (arquivo fora do Git) e o vínculo no arquivo `backend/.neon` (também fora do Git).

As tabelas **não** são criadas à mão: o próprio container da API aplica as migrations versionadas em `backend/prisma/migrations/` a cada deploy.

### 2. API: Render (Web Service com Docker)

| Configuração | Valor |
|---|---|
| Tipo | Web Service, plano Free |
| Repositório / branch | `Vorceek/reforcamais` / `main` |
| Root Directory | `backend` |
| Runtime | Docker (usa `backend/Dockerfile`) |
| Região | Ohio ou Virginia (US East) |
| Health Check Path | `/api/health` |
| Auto-Deploy | Ativado: cada push na `main` gera novo deploy |

Variáveis de ambiente (aba *Environment*):

| Variável | Conteúdo |
|---|---|
| `DATABASE_URL` | String de conexão direta do Neon |
| `JWT_SECRET` | 64 caracteres aleatórios (gerado com `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) |
| `CORS_ORIGIN` | URL exata da Vercel, sem barra final (ex.: `https://reforcamais.vercel.app`) |
| `REGISTER_CODE` | Código de convite que a coordenação repassa aos voluntários (obrigatório em produção) |

O que acontece em cada deploy:
1. O Render baixa o código e constrói a imagem a partir do `Dockerfile` (Node 22 slim + OpenSSL, `npm ci --omit=dev` e geração do Prisma Client).
2. Ao iniciar o container, roda `npx prisma migrate deploy` (aplica migrations pendentes) e depois `node src/server.js`.
3. O Render só direciona tráfego para a nova versão quando `/api/health` responde 200. Se falhar, a versão anterior continua no ar.

HTTPS: certificado TLS automático, fornecido pelo Render.

### 3. Frontend PWA: Vercel

| Configuração | Valor |
|---|---|
| Plano | Hobby (gratuito) |
| Repositório / branch de produção | `Vorceek/reforcamais` / `main` |
| Root Directory | `frontend` |
| Framework Preset | Vite (build `npm run build`, saída `dist`) |
| Variável de ambiente | `VITE_API_URL` = URL do Render, sem `/api` e sem barra final |
| Preview Deployments | Ativado: cada Pull Request ganha uma URL própria |

Observações:
- `VITE_API_URL` é embutida no build. Se a URL da API mudar, é preciso fazer *Redeploy* na Vercel.
- O build gera `manifest.webmanifest` e `sw.js`. A Vercel serve tudo via HTTPS, requisito para instalar o PWA e registrar o service worker.
- Os *previews* da Vercel não conseguem chamar a API de produção, de propósito: o CORS só libera o domínio oficial.

### 4. CI/CD: GitHub Actions

Arquivo: [.github/workflows/ci.yml](../.github/workflows/ci.yml). Roda em todo push e Pull Request para `main` e `develop`.

| Job | Etapas |
|---|---|
| `frontend` | `npm ci`, lint (oxlint), testes (vitest), build do PWA, `npm audit` (dependências de produção) |
| `backend` | Sobe um PostgreSQL 18 temporário, `npm ci`, lint (ESLint), `prisma migrate deploy`, testes de integração da API, `npm audit`, build da imagem Docker |

A entrega contínua é feita pelas integrações nativas da Vercel e do Render com o GitHub: ao receber um push na `main`, cada um publica a sua parte.

### 5. Segurança aplicada na infraestrutura

- **HTTPS** em todas as pontas (Vercel, Render e conexão TLS com o Neon).
- **Segredos** só nas variáveis de ambiente dos painéis. O `.gitignore` bloqueia `.env`, e o repositório traz apenas `.env.example`.
- **CORS** restrito ao domínio oficial do frontend.
- **Autenticação** JWT (8 h) e senhas com `scrypt` + salt. Limite de tentativas no login e no cadastro.
- **Cadastro de tutor** protegido por código de convite (`REGISTER_CODE`), para que só voluntários autorizados acessem dados de alunos (LGPD).
- **Container** roda com usuário sem privilégios (`node`), não como root.
- **Dependências** auditadas no CI (`npm audit --audit-level=high`).

### 6. Simplificações em relação à modelagem da Entrega 1

A modelagem (diagramas) representa a arquitetura-alvo. A versão publicada é um MVP e, por enquanto:
- organiza a API em módulos simples (`auth`, `routes`, `db`) em vez das 4 camadas da Clean Architecture;
- usa o Cache Storage do service worker (Workbox) para o modo offline, em vez de IndexedDB;
- não implementa notificações push (Firebase Cloud Messaging), login com Google, Sentry nem UptimeRobot.

Esses itens continuam previstos como evolução.

## Ativação da infraestrutura (checklist)
- [x] Conta no GitHub e repositório público `reforcamais`
- [x] CI no GitHub Actions (lint, testes, build, auditoria e build Docker)
- [x] Conta no Neon, projeto criado (`wild-mode-64840929`, AWS us-east-1, PostgreSQL 18) e vinculado com o Neon CLI
- [x] Conta no Render com login GitHub e Web Service `reforcamais-api` (`backend/`, Dockerfile, health check `/api/health`)
- [x] Variáveis no Render: `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `REGISTER_CODE`
- [x] Conta na Vercel com login GitHub e projeto importado (`frontend/`): https://reforcamais-eta.vercel.app
- [ ] `VITE_API_URL` na Vercel (após o deploy da API) e redeploy
- [x] `CORS_ORIGIN` no Render com a URL definitiva da Vercel
- [ ] Testar a instalação do PWA em um celular real
- [ ] (Evolução) Firebase Cloud Messaging, Sentry e UptimeRobot
