import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      manifest: {
        name: 'Reforça+: Reforço Escolar Comunitário',
        short_name: 'Reforça+',
        description: 'Conecta tutores voluntários a alunos da rede pública.',
        lang: 'pt-BR',
        start_url: '/',
        display: 'standalone',
        theme_color: '#1f4e79',
        background_color: '#f7f9fc',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: {
        runtimeCaching: [
          {
            // Leituras da API: tenta a rede e, offline (ou com o servidor "acordando"), usa o cache.
            // Função em vez de RegExp porque a API está em outra origem; é serializada para o SW.
            urlPattern: ({ url, request }) =>
              request.method === 'GET' && url.pathname.startsWith('/api/') && !url.pathname.startsWith('/api/auth'),
            handler: 'NetworkFirst',
            options: {
              cacheName: 'api',
              networkTimeoutSeconds: 5,
              expiration: { maxEntries: 50, maxAgeSeconds: 8 * 3600 }, // mesma validade do token
              cacheableResponse: { statuses: [200] },
            },
          },
        ],
      },
    }),
  ],
  test: { environment: 'node', pool: 'forks' }, // forks: o pool de threads falha de forma intermitente no Windows
})
