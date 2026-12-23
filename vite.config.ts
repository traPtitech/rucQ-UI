import pkg from './package.json'
import { fileURLToPath, URL } from 'node:url'

import { defineConfig, loadEnv, type PluginOption } from 'vite'
import vue from '@vitejs/plugin-vue'
import vueDevTools from 'vite-plugin-vue-devtools'
import vuetify from 'vite-plugin-vuetify'
import { VitePWA } from 'vite-plugin-pwa'
import { visualizer } from 'rollup-plugin-visualizer'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const hash = env.COMMIT_HASH?.slice(0, 7)
  // 環境変数からコミットハッシュの先頭 7 文字を取得

  if (hash) console.log(`v${pkg.version}, hash: ${hash}`)

  return {
    define: {
      __APP_VERSION__: JSON.stringify(pkg.version),
      __COMMIT_HASH__: hash ? JSON.stringify(hash) : undefined,
    },
    plugins: [
      visualizer() as PluginOption,
      vue(),
      vueDevTools(),
      vuetify({
        styles: {
          configFile: 'src/styles/settings.scss',
        },
      }),
      VitePWA({
        // MSW は同じ scope の Service Worker を登録する。MSW モードでは PWA 自体を
        // 無効化して、開発用・ビルド時のどちらでも Worker を生成・登録させない。
        disable: mode === 'msw',
        registerType: 'autoUpdate',
        manifest: {
          name: 'rucQ',
          short_name: 'rucQ',
          theme_color: '#ffffff',
          display: 'standalone',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icons/android-chrome-192x192.png',
              sizes: '192x192',
              type: 'image/png',
            },
            {
              src: '/icons/android-chrome-512x512.png',
              sizes: '512x512',
              type: 'image/png',
            },
            {
              src: '/icons/android-chrome-192x192-maskable.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'maskable',
            },
            {
              src: '/icons/android-chrome-512x512-maskable.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        includeAssets: [
          'favicon.ico',
          'apple-touch-icon.png',
          'android-chrome-192x192.png',
          'android-chrome-512x512.png',
          'android-chrome-192x192-maskable.png',
          'android-chrome-512x512-maskable.png',
          'icon-transparent.svg',
          'logo.svg',
          'logo-bg.svg',
          'logo-white.svg',
        ],
        // Service Worker
        workbox: {
          disableDevLogs: true, // workbox のログを無効化
          globPatterns: ['**/*.{js,css,html,svg,png,jpg,webp,woff2}'],
          // 通常のページ遷移は配信中の HTML を使い、通信できない場合だけ保存済みの HTML を使う。
          // API・認証・静的ファイルのリクエストには SPA の HTML を返さない。
          navigateFallback: null,
          runtimeCaching: [
            {
              urlPattern: ({ request, url, sameOrigin }) =>
                sameOrigin &&
                request.mode === 'navigate' &&
                !/^\/(api|login|_oauth|assets)(\/|$)/.test(url.pathname),
              handler: 'NetworkOnly',
              options: {
                precacheFallback: { fallbackURL: '/index.html' },
                // 端末がキャッシュも破棄していた場合はブラウザの Load failed を避ける。
                plugins: [
                  {
                    handlerDidError: async () =>
                      new Response(
                        '<!doctype html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>rucQ</title><p>rucQ を開けませんでした。通信状況を確認してください。</p><a href="">再読み込み</a></html>',
                        { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } },
                      ),
                  },
                ],
              },
            },
          ],
        },
        devOptions: { enabled: true },
      }),
    ],
    resolve: {
      alias: {
        '@': fileURLToPath(new URL('./src', import.meta.url)),
      },
    },
    server: {
      proxy:
        mode === 'staging'
          ? {
              '/api': {
                target: 'https://rucq-dev.trapti.tech',
                changeOrigin: true,
                headers: {
                  Cookie: env.STAGING_COOKIE,
                },
              },
            }
          : mode === 'production'
            ? {
                '/api': {
                  target: 'https://rucq.trap.jp',
                  changeOrigin: true,
                  headers: {
                    Cookie: env.PRODUCTION_COOKIE,
                  },
                },
              }
            : mode === 'development'
              ? {
                  '/api': {
                    target: 'http://localhost:8080',
                    changeOrigin: true,
                    configure: (proxy) => {
                      proxy.on('proxyReq', (proxyReq) => {
                        const traqId = env.MY_TRAQ_ID
                        if (traqId) proxyReq.setHeader('X-Forwarded-User', traqId)
                      })
                    },
                  },
                }
              : ({} as Record<string, string>),
    },
  }
})
