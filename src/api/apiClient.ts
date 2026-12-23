import createClient from 'openapi-fetch'
import type { paths } from '@/api/schema'
import { AuthenticationError, handleAuthentication } from '@/lib/auth'

export const apiClient = createClient<paths>({ redirect: 'manual' })

apiClient.use({
  onResponse({ response }) {
    if (response.type === 'opaqueredirect' || response.status === 401) {
      handleAuthentication()
      throw new AuthenticationError()
    }
  },
})
