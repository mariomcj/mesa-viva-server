import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { GOOGLE_PLAY_URL, SITE_URL } from './src/config'
import { seo } from './seo'

// A pasta "landing/" evita choque com os arquivos que já existem no public/ do servidor.
export default defineConfig({
  plugins: [
    react(),
    seo(),
    tailwindcss(),
    {
      // Leva os links de src/config.ts para o SEO do index.html.
      name: 'links-do-config',
      transformIndexHtml: (html) => html.replaceAll('%PLAY_URL%', GOOGLE_PLAY_URL).replaceAll('%SITE_URL%', SITE_URL),
    },
  ],
  build: {
    assetsDir: 'landing',
    target: 'es2020',
    cssCodeSplit: true,
  },
})
