import { configureHttpClient } from '@innos/api'
import { refreshTokenRequest } from '../features/auth/api'
import { useAuthStore } from '../features/auth/store'

configureHttpClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000',
  getAccessToken: () => useAuthStore.getState().accessToken,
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
  },
})
