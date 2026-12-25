import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  // Link previews need an absolute image address; Vercel supplies the domain.
  const host = loadEnv(mode, '.', 'VERCEL_').VERCEL_PROJECT_PRODUCTION_URL
  return {
    plugins: [
      react(),
      tailwindcss(),
      {
        name: 'share-card',
        transformIndexHtml: () =>
          host
            ? [
                { tag: 'meta', attrs: { property: 'og:url', content: `https://${host}/` }, injectTo: 'head' as const },
                { tag: 'meta', attrs: { property: 'og:image', content: `https://${host}/og.png` }, injectTo: 'head' as const },
                { tag: 'meta', attrs: { name: 'twitter:card', content: 'summary_large_image' }, injectTo: 'head' as const },
              ]
            : [],
      },
    ],
    // three.js is inherently large; it is lazy-loaded behind the title screen.
    build: { target: 'es2022', chunkSizeWarningLimit: 1300 },
  }
})
