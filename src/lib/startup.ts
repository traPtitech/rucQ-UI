import type { RouterHistory } from 'vue-router'
import { ref } from 'vue'
import { AuthenticationError } from '@/api/apiClient'

export const startupError = ref('')
const returnKey = 'rucq:login-return'
const isLogin = location.pathname === '/login'

export function finishLogin(history: Pick<RouterHistory, 'replace'>) {
  try {
    if (isLogin) {
      const target = new URL(sessionStorage.getItem(returnKey) ?? '/', location.origin)
      const allowed =
        target.origin === location.origin &&
        target.pathname !== '/login' &&
        !target.pathname.startsWith('//')
      history.replace(allowed ? target.pathname + target.search + target.hash : '/')
    }
    sessionStorage.removeItem(returnKey)
  } catch {
    if (isLogin) history.replace('/')
  }
}

export function handleStartupError(error: unknown) {
  console.error(error)
  if (!(error instanceof AuthenticationError)) {
    startupError.value = '通信環境を確認してもう一度お試しください。'
    return
  }
  if (import.meta.env.DEV) {
    startupError.value = '開発環境の Cookie の設定と有効期限を確認してください。'
    return
  }
  // セッションに遷移先を記録できない場合も、自動遷移を繰り返さない。
  try {
    if (!isLogin && !sessionStorage.getItem(returnKey)) {
      sessionStorage.setItem(returnKey, location.href)
      location.replace('/login')
      return
    }
  } catch (storageError) {
    console.error(storageError)
  }
  startupError.value = 'ログインできませんでした。Cookie の設定を確認してください。'
}

export function retry() {
  try {
    if (!isLogin) sessionStorage.removeItem(returnKey)
  } finally {
    location.reload()
  }
}
