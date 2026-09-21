import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  // Только в памяти (не сохраняется) — настоящий access token живёт ≤15 минут,
  // и его сохранение в localStorage было бы просто более крупной мишенью для
  // XSS без какой-либо пользы. Обновляется из httpOnly refresh cookie при
  // каждой загрузке страницы, см. вызов refresh при загрузке приложения в
  // app/api-config.ts.
  accessToken: string | null
  isAuthenticated: boolean
  // True, пока этот вызов refresh при загрузке приложения не разрешится —
  // RequireAuth ждёт этого вместо немедленного редиректа, поскольку теперь
  // isAuthenticated всегда стартует с false при свежей загрузке страницы.
  isBootstrapping: boolean
  // Лёгкая сохраняемая UX-подсказка ("логинился в этом браузере раньше"),
  // например для мгновенного CTA при первом рендере на landing-странице — НЕ
  // источник истины для состояния авторизации, которым всегда является
  // refresh при загрузке приложения.
  hasLoggedInBefore: boolean
  setAuthenticated: (access: string) => void
  clear: () => void
  finishBootstrap: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      isAuthenticated: false,
      isBootstrapping: true,
      hasLoggedInBefore: false,
      setAuthenticated: (access) => set({ accessToken: access, isAuthenticated: true, hasLoggedInBefore: true }),
      clear: () => set({ accessToken: null, isAuthenticated: false }),
      finishBootstrap: () => set({ isBootstrapping: false }),
    }),
    {
      name: 'innos-admin-auth',
      partialize: (state) => ({ hasLoggedInBefore: state.hasLoggedInBefore }),
    },
  ),
)
