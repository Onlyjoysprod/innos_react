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
    try {
      const tokens = await refreshTokenRequest()
      useAuthStore.getState().setAuthenticated(tokens.access)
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

// The access token is no longer persisted (see features/auth/store.ts) — on
// every fresh page load it starts null, so the httpOnly refresh cookie (if
// any) is the only way to tell whether the visitor is actually still logged
// in. Fired once here, as early as possible (this module is imported before
// AppProviders renders — see main.tsx), silently: a failure just means
// "not logged in", not an error worth a toast.
refreshTokenRequest()
  .then((tokens) => useAuthStore.getState().setAuthenticated(tokens.access))
  .catch(() => undefined)
  .finally(() => useAuthStore.getState().finishBootstrap())
