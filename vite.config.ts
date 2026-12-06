import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// `vite --mode demo` (npm run dev:demo / build:demo) activa la versión de demostración con datos ficticios
export default defineConfig(({ mode }) => ({
  define: { __MODO_DEMO__: JSON.stringify(mode === 'demo') },
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  plugins: [react(), tailwindcss(), VitePWA({
    registerType: 'autoUpdate',
    includeAssets: ['favicon.svg', 'favicon.ico', 'apple-touch-icon-180x180.png'],
    manifest: {
      id: '/',
      name: 'Junta de Agua · Comunidad Demo',
      short_name: 'Junta de Agua',
      description: 'Control financiero para juntas de agua comunitarias: ingresos, egresos y Estado de Resultados.',
      lang: 'es-HN',
      dir: 'ltr',
      categories: ['finance', 'productivity'],
      // Azul de marca: pantalla de carga de Android (fondo azul + gota blanca).
      // Dentro de la app manda la etiqueta <meta name="theme-color"> de index.html (barra clara).
      theme_color: '#1e4f8a',
      background_color: '#1e4f8a',
      display: 'standalone',
      display_override: ['standalone'],
      start_url: '/',
      scope: '/',
      icons: [
        { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
        { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    workbox: {
      navigateFallback: '/index.html',
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff2}'],
      // Las pantallas de carga de iPhone solo se usan al abrir la app instalada; no hace falta guardarlas
      globIgnores: ['**/apple-splash-*'],
      maximumFileSizeToCacheInBytes: 5 * 1024 * 1024,
    },
  })],
}))