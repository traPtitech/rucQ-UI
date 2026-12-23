import { createApp } from 'vue'
import router from '@/router'
import { createPinia } from 'pinia'
import { VueQueryPlugin } from '@tanstack/vue-query'
import { VueQueryDevtools } from '@tanstack/vue-query-devtools'
import { queryClient, restorePromise } from '@/lib/queryClient'
import { vuetify } from '@/lib/vuetify'
import 'vuetify/styles'
import '@mdi/font/css/materialdesignicons.css'
import { useUserStore, useCampStore } from './store'

import '@fontsource-variable/m-plus-2' // 'M PLUS 2 Variable'
import '@fontsource-variable/m-plus-code-latin/wdth.css' // 'M PLUS Code Latin Variable' の幅広バリアント
import '@fontsource-variable/reddit-sans' // 'Reddit Sans Variable'
import '@fontsource-variable/roboto' // 'Roboto Variable'

import App from './App.vue'
import { AuthenticationError, isLoginAttempt, startupError } from './lib/auth'

// eslint-disable-next-line @typescript-eslint/no-unsafe-argument
const app = createApp(App)
const pinia = createPinia()

// 画面の表示に失敗した場合も、再試行とキャッシュ削除を案内する。
const showApplicationError = (error: unknown) => {
  console.error(error)
  if (!startupError.value) {
    startupError.value = '画面を表示できませんでした。再試行するか、キャッシュを削除してください。'
  }
}
app.config.errorHandler = showApplicationError
router.onError(showApplicationError)

if (import.meta.env.DEV) {
  // 開発時だけ用いるtanstack queryのdevtools, キャッシュの中身が見れる
  app.component('VueQueryDevtools', VueQueryDevtools)
}

app.use(pinia)
app.use(vuetify)
app.use(VueQueryPlugin, { queryClient })

async function initializeApp() {
  if (location.pathname === '/login') {
    location.replace('/?login=1')
    return
  }

  if (import.meta.env.DEV && import.meta.env.MODE === 'msw') {
    const controller = navigator.serviceWorker.controller

    // 現在のページが PWA の Worker に制御されている場合は、登録を解除して制御を外す。
    if (controller && new URL(controller.scriptURL).pathname !== '/mockServiceWorker.js') {
      const registration = await navigator.serviceWorker.getRegistration()

      if (registration) {
        await registration.unregister()
      }

      window.location.reload()
      return
    }

    const { startWorker } = await import('./mocks/browser')
    await startWorker()
  }

  try {
    await restorePromise
  } catch (error) {
    // キャッシュを復元できない場合も API から初期化する。
    console.error(error)
  }

  await useUserStore().initUser()
  const campStore = useCampStore()
  const { campname } = router.resolve(location.pathname).params
  const knownCamp = campStore.allCamps.some((camp) => camp.displayId === campname)
  const refresh = campStore.refreshCamp()
  if (knownCamp) {
    // キャッシュにある合宿は表示を先に進める。
    void refresh.catch(console.error)
  } else {
    // 未知の URL は最新の合宿一覧を取得してから判定する。
    try {
      await refresh
    } catch (error) {
      if (
        error instanceof AuthenticationError ||
        !campStore.allCamps.length ||
        (campname && !campStore.allCamps.some((camp) => camp.displayId === campname))
      )
        throw error
    }
  }
  window.addEventListener('online', () => {
    if (campStore.hasRegistrationError) void campStore.refreshCamp().catch(console.error)
  })
  if (isLoginAttempt()) {
    router.options.history.replace('/')
  }
  app.use(router)
  app.mount('#app')

  if (typeof __COMMIT_HASH__ !== 'undefined' && __COMMIT_HASH__) {
    console.log(`Commit Hash: ${__COMMIT_HASH__}`)
  }
}

initializeApp().catch((error: unknown) => {
  console.error(error)
  if (!(error instanceof AuthenticationError) && !startupError.value) {
    startupError.value = '通信環境を確認してもう一度お試しください。'
  }
  if (startupError.value) app.mount('#app')
})
