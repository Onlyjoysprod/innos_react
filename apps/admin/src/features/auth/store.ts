import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthState {
  // In-memory only (not persisted) — the real access token lives ≤15min and
  // persisting it in localStorage would just be a bigger XSS target for no
  // benefit. Refreshed from the httpOnly refresh cookie on every page load,
  // see the boot-time refresh call in app/api-config.ts.
  accessToken: string | null
  isAuthenticated: boolean
  // True until that boot-time refresh call resolves — RequireAuth waits on
  // this instead of redirecting immediately, since isAuthenticated always
  // starts false on a fresh page load now.
  isBootstrapping: boolean
  // Lightweight persisted UX hint ("has logged in on this browser before"),
  // e.g. for an instant first-paint CTA on the landing page — NOT the
  // source of truth for auth state, which is always the boot-time refresh.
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
