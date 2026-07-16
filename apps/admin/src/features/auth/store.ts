import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface AuthTokens {
  access: string
  refresh: string
}

interface AuthState {
  accessToken: string | null
  refreshToken: string | null
  isAuthenticated: boolean
  setTokens: (tokens: AuthTokens) => void
  setAccessToken: (access: string) => void
  clear: () => void
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      isAuthenticated: false,
      setTokens: ({ access, refresh }) =>
        set({ accessToken: access, refreshToken: refresh, isAuthenticated: true }),
      setAccessToken: (access) => set({ accessToken: access }),
      clear: () => set({ accessToken: null, refreshToken: null, isAuthenticated: false }),
    }),
    { name: 'innos-admin-auth' },
  ),
)
