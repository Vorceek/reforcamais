# Reforça+: Reforço Escolar Comunitário (PWA)

**Prática Extensionista IV**
- Entrega 1: modelagem (diagramas e escolha da infraestrutura)
- Entrega 2: aplicação responsiva, PWA, API REST e configuração da infraestrutura

| | Link |
|---|---|
| Aplicação (PWA) | https://reforcamais-eta.vercel.app |
| Acesso para avaliação | tutor: `avaliador@reforcamais.app` / `Avaliacao2026`; família: `familia@reforcamais.app` / `Avaliacao2026` (contas de demonstração com dados fictícios) |
| API | https://reforcamais-api.onrender.com/api |
| Documentação da API | [backend/README.md](backend/README.md) |
| Responsividade e PWA | [frontend/README.md](frontend/README.md) |
| Configuração da infraestrutura | [docs/infraestrutura.md](docs/infraestrutura.md) |
| Apresentação final | [docs/apresentacao/](docs/apresentacao/) (slides em PPTX e PDF) |

## Integrantes
- Vinicios Andrei Mensen, RA 445509

## Problema social / domínio
Alunos da rede pública em situação de vulnerabilidade têm dificuldade de acesso a reforço escolar, enquanto voluntários (universitários, professores aposentados) não têm um canal organizado para oferecer ajuda. O **Reforça+** é um PWA que conecta tutores voluntários a alunos e famílias, permitindo:

- Cadastro de alunos, responsáveis e tutores voluntários;
- **Pedidos de aula:** a família descreve a dificuldade e a disponibilidade; um tutor voluntário aceita e a aula entra na agenda (o nome e o contato do aluno só ficam visíveis para quem aceitou);
- Agendamento de aulas de reforço (presencial em espaços comunitários ou on-line);
- Disponibilização de materiais de estudo com acesso **offline** (service worker + cache);
- Acompanhamento de frequência e progresso por disciplina *(evolução)*;
- Notificações push: lembrete de aula, novo material *(evolução)*.

Por ser PWA, funciona em qualquer smartphone (Android/iOS) sem loja de aplicativos, é instalável na tela inicial e resiliente a conexões instáveis - cenário comum na comunidade atendida.

## Stack tecnológica
| Camada | Tecnologia |
|---|---|
| Frontend PWA | React 19 + Vite 8 + vite-plugin-pwa (Workbox), CSS responsivo mobile-first, ícones Lucide, fontes Public Sans e Source Serif |
| Backend API | Node.js 22 + Express 5 + Prisma 6 (REST/JSON, JWT, validação com zod) |
| Banco de dados | PostgreSQL 18 |
| CI/CD | GitHub Actions |
| Hospedagem | Vercel (frontend), Render (API), Neon (PostgreSQL) |

## Diagramas
Fontes em PlantUML em `docs/diagramas/` e imagens renderizadas em `docs/imagens/`.

| Diagrama | Fonte | Imagem |
|---|---|---|
| UML de Pacotes (arquitetura da aplicação) | [01-diagrama-pacotes.puml](docs/diagramas/01-diagrama-pacotes.puml) | ![Pacotes](docs/imagens/01-diagrama-pacotes.png) |
| Arquitetura de Implantação (UML Deployment) | [02-diagrama-implantacao.puml](docs/diagramas/02-diagrama-implantacao.puml) | ![Implantação](docs/imagens/02-diagrama-implantacao.png) |
| Arquitetura DevOps (CI/CD) | [03-diagrama-devops.puml](docs/diagramas/03-diagrama-devops.puml) | ![DevOps](docs/imagens/03-diagrama-devops.png) |

Para regerar as imagens: `java -jar plantuml.jar -tpng -o ../imagens docs/diagramas/*.puml`

## Telas (Entrega 2)

| Desktop: painel inicial | Desktop: agenda de aulas |
|---|---|
| ![Painel inicial no desktop](docs/imagens/telas/05-inicio-desktop.png) | ![Agenda no desktop](docs/imagens/telas/06-aulas-desktop.png) |

| Desktop: alunos | Desktop: nova aula |
|---|---|
| ![Alunos no desktop](docs/imagens/telas/07-alunos-desktop.png) | ![Janela de nova aula](docs/imagens/telas/09-nova-aula-desktop.png) |

| Celular: início | Celular: agenda | Celular offline | Tablet |
|---|---|---|---|
| ![Início no celular](docs/imagens/telas/02-inicio-mobile.png) | ![Agenda no celular](docs/imagens/telas/03-aulas-mobile.png) | ![Modo offline](docs/imagens/telas/04-offline-mobile.png) | ![Início no tablet](docs/imagens/telas/10-inicio-tablet.png) |

| Família: pedir aula | Família: aula marcada | Tutor: mural de pedidos |
|---|---|---|
| ![Pedir aula no celular](docs/imagens/telas/14-pedir-aula-mobile.png) | ![Aula marcada no celular](docs/imagens/telas/18-aula-marcada-mobile.png) | ![Mural de pedidos no desktop](docs/imagens/telas/16-mural-desktop.png) |

## O que foi implementado (Entrega 2)

| Requisito | Onde | Resumo |
|---|---|---|
| Responsividade | [frontend/src/index.css](frontend/src/index.css) | Mobile-first: barra de navegação no rodapé e tabelas empilhadas no celular; grade de indicadores no tablet; barra lateral fixa, tabelas completas e janelas modais no desktop |
| PWA | [frontend/vite.config.js](frontend/vite.config.js) | Manifest, ícones (incluindo maskable), service worker com precache do app e cache `NetworkFirst` da API, botão de instalação e atualização automática; instalável e funcional offline |
| API | [backend/](backend/) | REST/JSON com JWT e dois perfis (tutor e família): alunos, aulas, materiais e pedidos de aula, validação, regras de permissão por perfil e testes de integração |
| Infraestrutura | [docs/infraestrutura.md](docs/infraestrutura.md) | Vercel (PWA) + Render (API em Docker) + Neon (PostgreSQL), CI no GitHub Actions |

## Como rodar localmente

```bash
# 1. Banco (Docker)
docker run -d --name reforcamais-pg -e POSTGRES_PASSWORD=dev -e POSTGRES_DB=reforcamais -p 5433:5432 postgres:18

# 2. API: http://localhost:3000/api
cd backend && cp .env.example .env   # preencha JWT_SECRET
npm install && npx prisma migrate deploy && npm run dev

# 3. PWA: http://localhost:5173
cd ../frontend && cp .env.example .env
npm install && npm run dev
```

Detalhes em [backend/README.md](backend/README.md) e [frontend/README.md](frontend/README.md).

## Infraestrutura de deploy
A escolha, a justificativa (Entrega 1) e a configuração de cada serviço (Entrega 2) estão em [docs/infraestrutura.md](docs/infraestrutura.md).

## Estrutura do repositório
```
.
├── README.md
├── docs/
│   ├── diagramas/        # fontes .puml
│   ├── imagens/          # .png / .svg renderizados e telas/ (prints da aplicação)
│   ├── infraestrutura.md # escolha, justificativa e configuração da infra
│   └── apresentacao/     # slides da apresentação final
├── .github/workflows/ci.yml  # CI: lint, testes, build, auditoria, build Docker
├── frontend/             # PWA React (responsivo + service worker)
└── backend/              # API REST Node.js + Prisma + Dockerfile
```
