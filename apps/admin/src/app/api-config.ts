import { configureHttpClient } from '@innos/api'
import { refreshTokenRequest } from '../features/auth/api'
import { useAuthStore } from '../features/auth/store'
import { useActAsStore } from '../features/superuser/store'
import { API_BASE_URL } from './apiBaseUrl'
import i18n from './i18n'

configureHttpClient({
  baseUrl: API_BASE_URL,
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

// Access token больше не сохраняется (см. features/auth/store.ts) — при
// каждой свежей загрузке страницы он стартует с null, поэтому httpOnly
// refresh cookie (если она есть) — единственный способ узнать, действительно
// ли посетитель всё ещё залогинен. Вызывается один раз здесь, как можно
// раньше (этот модуль импортируется до рендера AppProviders — см. main.tsx),
// молча: неудача просто означает "не залогинен", а не ошибку, достойную тоста.
refreshTokenRequest()
  .then((tokens) => useAuthStore.getState().setAuthenticated(tokens.access))
  .catch(() => undefined)
  .finally(() => useAuthStore.getState().finishBootstrap())
