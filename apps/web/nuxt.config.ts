import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-12',
  devtools: { enabled: false },
  modules: ['@pinia/nuxt', 'shadcn-nuxt'],
  shadcn: { prefix: 'Ui', componentDir: '@/components/ui' },
  vite: { plugins: [tailwindcss()] },
  runtimeConfig: {
    apiBaseUrl: 'http://127.0.0.1:4000',
    public: { socketUrl: '', demoUserEmail: '' },
  },
  app: {
    head: {
      htmlAttrs: { lang: 'ko' },
    },
  },
  css: ['pretendard/dist/web/variable/pretendardvariable-dynamic-subset.css', '~/assets/main.css'],
})
