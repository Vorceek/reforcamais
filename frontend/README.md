# Reforça+: Frontend (PWA responsivo)

Aplicação **React 19 + Vite 8**, instalável como app (**PWA**) via `vite-plugin-pwa` (Workbox), com layout **responsivo mobile-first** em CSS puro.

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

## Responsividade

Abordagem **mobile-first** em [src/index.css](src/index.css): os estilos base são para celular e duas *media queries* ampliam o layout.

| Largura | Navegação | Formulários | Lista de cards |
|---|---|---|---|
| < 600 px (celular) | Barra fixa no rodapé, com ícones (alcance do polegar) | 1 coluna | 1 coluna |
| 600 a 899 px (tablet) | Barra no rodapé | 2 colunas | 2 colunas |
| ≥ 900 px (desktop) | Abas no cabeçalho | 4 colunas | 3 colunas |

Outros cuidados:
- `meta viewport` com `viewport-fit=cover` e `env(safe-area-inset-bottom)`, para iPhones com notch.
- Áreas de toque com no mínimo 44 px.
- Campos com fonte de 16 px, que evita o zoom automático no iOS.
- Teclados adequados (`type="email"`, `type="tel"`, `type="url"`, `datetime-local`).
- Foco visível para navegação por teclado.

## PWA

Configurado em [vite.config.js](vite.config.js):

- **Manifest** (`manifest.webmanifest`): nome, `display: standalone`, cores do tema, ícones 64/192/512 px e ícone *maskable* (Android).
- **Service worker** (Workbox, `generateSW`):
  - *Precache* de todo o app (HTML, JS, CSS, ícones): a interface abre sem internet.
  - *Runtime cache* `NetworkFirst` para leituras da API (`GET /api/*`, exceto `/api/auth`). O app tenta a rede e, se estiver offline ou se o servidor demorar mais de 5 s (o plano gratuito do Render "dorme"), mostra os últimos dados salvos.
  - `registerType: 'autoUpdate'`: novas versões são instaladas sozinhas.
- **Aviso offline**: uma faixa no topo informa quando o aparelho está sem conexão.
- **Privacidade**: ao sair (logout), o cache de dados da API é apagado, para não deixar dados de alunos em aparelho compartilhado.
- Ícones gerados a partir de [public/logo.svg](public/logo.svg) com `@vite-pwa/assets-generator`.

### Como instalar
- **Android (Chrome)**: menu ⋮, opção *Instalar app* (ou o banner de instalação).
- **iPhone (Safari)**: botão Compartilhar, opção *Adicionar à Tela de Início*.
- **Desktop (Chrome/Edge)**: ícone de instalação na barra de endereço.

## Estrutura

```
frontend/
├── public/               # logo.svg, ícones PNG do PWA, favicon
├── src/
│   ├── main.jsx          # ponto de entrada
│   ├── App.jsx           # cabeçalho, abas, avisos offline/servidor acordando
│   ├── api.js            # cliente HTTP (fetch + token JWT) e sessão
│   ├── hooks.js          # useLista (carregar listas) e formatação de erros
│   ├── index.css         # estilos responsivos
│   └── pages/            # Login, Aulas, Alunos, Materiais
├── index.html
└── vite.config.js        # React + PWA (manifest e service worker)
```

## Variáveis de ambiente

| Variável | Descrição |
|---|---|
| `VITE_API_URL` | URL base da API, sem `/api` e sem barra final (ex.: `https://reforcamais-api.onrender.com`). Entra no build: ao mudar, é preciso fazer novo deploy |
