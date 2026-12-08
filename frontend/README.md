# Reforça+: Frontend (PWA responsivo)

Portal em **React 19 + Vite 8**, instalável como app (**PWA**) via `vite-plugin-pwa` (Workbox), com layout **responsivo mobile-first** em CSS puro, ícones vetoriais (Lucide) e fontes Public Sans e Source Serif servidas pelo próprio app (funcionam offline).

## Rodando localmente

```bash
cd frontend
cp .env.example .env     # VITE_API_URL=http://localhost:3000 (API local)
npm install
npm run dev              # http://localhost:5173
```

Para testar o PWA (o service worker só é gerado no build):

```bash
npm run build && npm run preview -- --port 5173
```

| Script | O que faz |
|---|---|
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Build de produção em `dist/` (gera `sw.js` e `manifest.webmanifest`) |
| `npm run preview` | Serve o build localmente |
| `npm test` | Testes (vitest) |
| `npm run lint` | oxlint |

## Telas

| Seção | O que oferece |
|---|---|
| Acesso | Entrar ou criar conta: família (cadastro aberto) ou tutor voluntário (com código de convite) |
| Início (tutor) | Painel com indicadores (aulas da semana, minhas aulas, alunos, materiais, pedidos no mural), próximas aulas, ações e equipe de tutores |
| Mural (tutor) | Pedidos abertos pelas famílias, sem nome nem telefone do aluno; filtros por disciplina e modalidade; aceitar marca a aula e a coloca na agenda |
| Pedidos (família) | Pedir aula (aluno, disciplina, dificuldade, modalidade aceita, horários) e acompanhar: aguardando tutor, aula marcada, realizada ou cancelado |
| Aulas | Agenda agrupada por dia, filtros "Próximas / Realizadas" e "Somente minhas aulas", marcação de "Hoje", link da chamada ou local |
| Alunos | Tabela com busca por nome (sem diferenciar acentos), telefone clicável, edição e exclusão. A família vê só os próprios alunos; o tutor vê os compartilhados e os que atende |
| Materiais | Tabela com busca, filtro por disciplina, ícone conforme o tipo de link (PDF, vídeo, página) e botão "Abrir". Só leitura para a família |

Cadastro e edição acontecem em janelas modais (elemento `<dialog>` nativo). Exclusões pedem confirmação e todas as ações mostram um aviso rápido de sucesso ou erro.

## Responsividade

Abordagem **mobile-first** em [src/index.css](src/index.css): os estilos base são para celular e as *media queries* ampliam o layout.

| Largura | Navegação | Conteúdo | Formulários |
|---|---|---|---|
| < 600 px (celular) | Barra fixa no rodapé, com ícones (alcance do polegar) | Indicadores em 2 colunas; tabelas viram cartões empilhados, com o rótulo de cada campo | Painel deslizante que sobe do rodapé; campos em 1 coluna; botão principal em largura total |
| 600 a 1023 px (tablet) | Barra no rodapé | Indicadores em 5 colunas; tabelas completas a partir de 768 px | Janela modal centralizada, campos em 2 colunas |
| ≥ 1024 px (desktop) | Barra lateral fixa com o usuário e o botão de instalação | Painel inicial em 2 colunas, tabelas completas, agenda em lista | Janela modal centralizada |

Outros cuidados:
- `meta viewport` com `viewport-fit=cover` e `env(safe-area-inset-*)`, para celulares com notch.
- Áreas de toque com no mínimo 44 px.
- Campos com fonte de 16 px, que evita o zoom automático no iOS.
- Teclados adequados (`type="email"`, `type="tel"`, `type="url"`, `type="search"`, `datetime-local`).
- Foco visível para navegação por teclado; janelas modais prendem o foco e fecham com Esc; abas e seções com `role`/`aria-current`.

## PWA

Configurado em [vite.config.js](vite.config.js):

- **Manifest** (`manifest.webmanifest`): nome, `display: standalone`, cores do tema, ícones 64/192/512 px e ícone *maskable* (Android).
- **Service worker** (Workbox, `generateSW`):
  - *Precache* de todo o app (HTML, JS, CSS, fontes, ícones): a interface abre sem internet.
  - *Runtime cache* `NetworkFirst` para leituras da API (`GET /api/*`, exceto `/api/auth`). O app tenta a rede e, se estiver offline ou se o servidor demorar mais de 5 s (o plano gratuito do Render "dorme"), mostra os últimos dados salvos. O cache expira em 8 h, a mesma validade do token.
  - `registerType: 'autoUpdate'` + `registerSW({ immediate: true })` em [src/main.jsx](src/main.jsx): quando uma versão nova é publicada, o app recarrega sozinho.
- **Botão "Instalar aplicativo"**: o app captura o evento `beforeinstallprompt` e mostra o botão na tela de acesso, na barra lateral (desktop) e no cabeçalho (celular). Em navegadores sem esse evento (Safari), a instalação é feita pelo menu do navegador.
- **Avisos**: faixa no topo quando o aparelho está sem conexão ou quando o servidor está iniciando.
- **Privacidade**: ao sair (logout), o cache de dados da API é apagado, para não deixar dados de alunos em aparelho compartilhado.
- Ícones gerados a partir de [public/logo.svg](public/logo.svg) com `@vite-pwa/assets-generator`.

### Como instalar
- **Android (Chrome)**: botão "Instalar aplicativo" no portal, ou menu ⋮, opção *Instalar app*.
- **iPhone (Safari)**: botão Compartilhar, opção *Adicionar à Tela de Início*.
- **Desktop (Chrome/Edge)**: botão "Instalar aplicativo" na barra lateral, ou o ícone de instalação na barra de endereço.

## Estrutura

```
frontend/
├── public/               # logo.svg, ícones PNG do PWA, favicon
├── src/
│   ├── main.jsx          # ponto de entrada, fonte e registro do service worker
│   ├── App.jsx           # estrutura (barra lateral, cabeçalho, navegação por perfil), sessão e instalação
│   ├── api.js            # cliente HTTP (fetch + token JWT) e sessão
│   ├── hooks.js          # useLista (carregar listas), useAgora e formatação de erros
│   ├── ui.jsx            # componentes compartilhados: cabeçalho de página, Modal, confirmação, avisos, avatar, etiqueta
│   ├── avisos.js         # funções confirmar() e avisar() usadas pelas telas
│   ├── formato.js        # datas em pt-BR, iniciais, busca sem acentos
│   ├── index.css         # estilos responsivos (tokens de cor, componentes, media queries)
│   └── pages/            # Login, Inicio, Pedidos (mural do tutor e pedidos da família), Aulas, Alunos, Materiais
├── index.html
└── vite.config.js        # React + PWA (manifest e service worker)
```

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `VITE_API_URL` | URL base da API, sem `/api` e sem barra final (ex.: `https://reforcamais-api.onrender.com`). Entra no build: ao mudar, é preciso fazer novo deploy |
