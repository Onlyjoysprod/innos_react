import { create } from 'zustand'
import { persist } from 'zustand/middleware'

interface ActAsState {
  actAsUserId: number | null
  actAsUserLabel: string | null
  setActAs: (id: number, label: string) => void
  clear: () => void
}

export const useActAsStore = create<ActAsState>()(
  persist(
    (set) => ({
      actAsUserId: null,
      actAsUserLabel: null,
      setActAs: (id, label) => set({ actAsUserId: id, actAsUserLabel: label }),
      clear: () => set({ actAsUserId: null, actAsUserLabel: null }),
    }),
    { name: 'innos-admin-act-as' },
  ),
)
