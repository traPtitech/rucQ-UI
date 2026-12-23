import { ref } from 'vue'

export class AuthenticationError extends Error {
  constructor() {
    super('ログインが必要です。')
  }
}

export const startupError = ref('')
let redirecting = false

const hasLoginQuery = () => new URLSearchParams(location.search).has('login')

export function handleAuthentication() {
  if (redirecting) return
  if (!import.meta.env.DEV && location.pathname !== '/login' && !hasLoginQuery()) {
    redirecting = true
    location.replace('/login')
    return
  }
  startupError.value = import.meta.env.DEV
    ? '開発環境の Cookie の設定と有効期限を確認してください。'
    : 'ログインできませんでした。Cookie の設定を確認してください。'
}

export function retry() {
  if (hasLoginQuery()) location.replace('/')
  else location.reload()
}
