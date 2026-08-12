import { randomId } from '@mantine/hooks'
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

const MAX_ENTRIES = 50

export interface NotificationHistoryEntry {
  id: string
  message: string
  title?: string
  color?: string
  createdAt: number
}

interface NotificationHistoryState {
  entries: NotificationHistoryEntry[]
  // Bumped when a toast actually closes (not when it's archived — archiving
  // happens immediately on show, for reliable capture) so the bell icon can
  // animate at the moment the toast visually disappears, per the user's ask.
  pulseToken: number
  add: (entry: Omit<NotificationHistoryEntry, 'id' | 'createdAt'>) => void
  triggerPulse: () => void
  clear: () => void
}

export const useNotificationHistoryStore = create<NotificationHistoryState>()(
  persist(
    (set) => ({
      entries: [],
      pulseToken: 0,
      // randomId() (Mantine's own Math.random-based generator, same one
      // notifications.show() itself uses) — not crypto.randomUUID(), which
      // is undefined outside a secure context (HTTPS or localhost) and would
      // throw on any plain-HTTP staging/QA deploy. A local, ephemeral toast-
      // history id has no uniqueness/security requirement that needs real
      // crypto randomness anyway.
      add: (entry) =>
        set((state) => ({
          entries: [{ ...entry, id: randomId(), createdAt: Date.now() }, ...state.entries].slice(0, MAX_ENTRIES),
        })),
      triggerPulse: () => set((state) => ({ pulseToken: state.pulseToken + 1 })),
      clear: () => set({ entries: [] }),
    }),
    { name: 'innos-admin-notification-history', partialize: (state) => ({ entries: state.entries }) },
  ),
)
