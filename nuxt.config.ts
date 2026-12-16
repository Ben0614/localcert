// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  modules: ['@nuxt/eslint', '@pinia/nuxt'],
  devtools: { enabled: true },
  css: ['~/assets/css/main.css'],
  app: { head: { htmlAttrs: { lang: 'zh-Hant' } } },
  // 介紹頁預先渲染（SEO）；工具頁只在瀏覽器執行，名單不經過伺服器
  routeRules: {
    '/': { prerender: true },
    '/app': { ssr: false },
    '/app/**': { ssr: false },
  },
  compatibilityDate: '2025-07-15',
})
