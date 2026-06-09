import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'
import { fileURLToPath, URL } from 'node:url'

// GitHub Pages 项目站点部署在 /echo-archive/ 子路径下。
// 本地 dev 用根路径，构建产物用子路径，二者通过 command 区分。
export default defineConfig(({ command }) => {
  const base = command === 'build' ? '/echo-archive/' : '/'
  return {
    base,
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    plugins: [
      react(),
      VitePWA({
        registerType: 'autoUpdate',
        injectRegister: 'auto',
        includeAssets: ['favicon.svg', 'apple-touch-icon-180x180.png'],
        manifest: {
          name: '回响档案馆',
          short_name: '回响档案馆',
          description: '世界正被遗忘侵蚀，失物化作残响漂入这座夹缝中的档案馆。归档残响，唤醒它们对抗遗忘。',
          lang: 'zh-CN',
          theme_color: '#0b0e16',
          background_color: '#0b0e16',
          display: 'standalone',
          orientation: 'any',
          categories: ['games', 'entertainment'],
          icons: [
            { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
            { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
            { src: 'maskable-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
            { src: 'favicon.svg', sizes: 'any', type: 'image/svg+xml', purpose: 'any' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,woff2,json}'],
          // 子路径部署下，离线刷新回落到入口
          navigateFallback: 'index.html',
          cleanupOutdatedCaches: true,
          maximumFileSizeToCacheInBytes: 8 * 1024 * 1024,
        },
        devOptions: {
          enabled: false,
        },
      }),
    ],
    build: {
      target: 'es2020',
      sourcemap: false,
      chunkSizeWarningLimit: 2200,
    },
  }
})
