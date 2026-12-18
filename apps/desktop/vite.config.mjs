import { fileURLToPath } from 'node:url'
import vue from '@vitejs/plugin-vue'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: { outDir: 'dist/ui', license: true },
  plugins: [vue(), tailwindcss()],
  resolve: {
    alias: {
      '~/services/workspace': fileURLToPath(new URL('./renderer/workspace.ts', import.meta.url)),
      '~': fileURLToPath(new URL('../web/app', import.meta.url)),
    },
  },
})
