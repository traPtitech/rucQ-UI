import createClient from 'openapi-fetch'
import type { paths } from '@/api/schema'

export class AuthenticationError extends Error {
  constructor() {
    super('ログインが必要です。')
  }
}

export const apiClient = createClient<paths>({ redirect: 'manual' })

apiClient.use({
  onResponse({ response }) {
    if (response.type === 'opaqueredirect' || response.status === 401) {
      throw new AuthenticationError()
    }
  },
})
