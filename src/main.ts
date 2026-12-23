import { AuthenticationError } from '@/api/apiClient'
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
import { startupError, finishLogin, handleStartupError } from './lib/startup'

// eslint-disable-next-line @typescript-eslint/no-unsafe-argument
const app = createApp(App)
const pinia = createPinia()

if (import.meta.env.DEV) {
  // 開発時だけ用いるtanstack queryのdevtools, キャッシュの中身が見れる
  app.component('VueQueryDevtools', VueQueryDevtools)
}

app.use(pinia)
app.use(vuetify)
app.use(VueQueryPlugin, { queryClient })

async function initializeApp() {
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
    // 既知の合宿はすぐに閲覧可能にする。参加登録は確認が済むまで待つ。
    void refresh.catch((error: unknown) => {
      if (error instanceof AuthenticationError) handleStartupError(error)
      else console.error(error)
    })
  } else {
    // 未知の URL や空の一覧では、最新情報を取得してから行き先を決める。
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
  finishLogin(router.options.history)
  app.use(router)
  app.mount('#app')

  if (typeof __COMMIT_HASH__ !== 'undefined' && __COMMIT_HASH__) {
    console.log(`Commit Hash: ${__COMMIT_HASH__}`)
  }
}

initializeApp().catch((error: unknown) => {
  handleStartupError(error)
  if (startupError.value) app.mount('#app')
})
