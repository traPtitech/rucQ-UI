import { QueryClient } from '@tanstack/vue-query'
import { persistQueryClient } from '@tanstack/query-persist-client-core'
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister'
import localforage from 'localforage'

// キャッシュの設定
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      gcTime: 7 * 24 * 60 * 60 * 1000, // 1週間
      staleTime: 60 * 60 * 1000, // 1h
    },
  },
})

let resetting = false
const asyncPersister = createAsyncStoragePersister({
  storage: {
    getItem: (key) => localforage.getItem<string>(key),
    removeItem: (key) => localforage.removeItem(key),
    // 購読解除前に予約された遅延書き込みも止める。
    setItem: async (key, value) => {
      if (!resetting) await localforage.setItem(key, value)
    },
  },
})

const [unsubscribe, restorePromise] = persistQueryClient({
  queryClient,
  persister: asyncPersister,
  maxAge: 7 * 24 * 60 * 60 * 1000, // 永続化キャッシュの寿命
  // API の接続先ごとにキャッシュを分離する。
  buster: `${__APP_VERSION__}:${import.meta.env.MODE}`,
  dehydrateOptions: {
    // データを持つクエリは永続化する
    shouldDehydrateQuery: (query) => query.state.data !== undefined,
  },
})

export async function resetCache() {
  resetting = true
  unsubscribe()
  queryClient.clear()
  await asyncPersister.removeClient()

  const scope = new URL(import.meta.env.BASE_URL, location.origin).href
  const registration =
    'serviceWorker' in navigator ? await navigator.serviceWorker.getRegistration(scope) : undefined
  if (registration?.scope === scope && import.meta.env.MODE !== 'msw') {
    await registration.unregister()
  }
  if ('caches' in window) {
    const names = await caches.keys()
    await Promise.all(
      names
        .filter((name) => name.startsWith('workbox-') && name.endsWith(`-${scope}`))
        .map((name) => caches.delete(name)),
    )
  }
  location.reload()
}

export { queryClient, restorePromise }
