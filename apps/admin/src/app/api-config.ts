import { configureHttpClient } from '@innos/api'
import { refreshTokenRequest } from '../features/auth/api'
import { useAuthStore } from '../features/auth/store'
import { useActAsStore } from '../features/superuser/store'
import i18n from './i18n'

configureHttpClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000',
  getAccessToken: () => useAuthStore.getState().accessToken,
  getLanguage: () => i18n.language,
  getActAsUserId: () => useActAsStore.getState().actAsUserId,
  refreshAccessToken: async () => {
    const refresh = useAuthStore.getState().refreshToken
    if (!refresh) return null
    try {
      const tokens = await refreshTokenRequest(refresh)
      useAuthStore.getState().setTokens(tokens)
      return tokens.access
    } catch {
      return null
    }
  },
  onAuthFailure: () => {
    useAuthStore.getState().clear()
    useActAsStore.getState().clear()
  },
})
