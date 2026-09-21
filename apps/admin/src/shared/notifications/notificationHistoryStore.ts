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
  // Увеличивается, когда тост реально закрывается (а не когда он архивируется —
  // архивирование происходит сразу при показе, для надёжного захвата), чтобы иконка
  // колокольчика могла анимироваться в момент визуального исчезновения тоста,
  // как просил пользователь.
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
      // randomId() (собственный генератор Mantine на основе Math.random, тот же,
      // что использует сам notifications.show()) — а не crypto.randomUUID(), который
      // не определён вне безопасного контекста (HTTPS или localhost) и упал бы
      // на любом обычном HTTP-деплое staging/QA. Локальный, эфемерный id записи
      // истории тостов в любом случае не имеет требований к уникальности/безопасности,
      // которым нужна настоящая криптографическая случайность.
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
