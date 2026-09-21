import { ApiError } from '@innos/api'
import type { TFunction } from 'i18next'

function firstMessage(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined
  return Array.isArray(value) ? value[0] : value
}

// Урезанный порт extractErrorMessage из apps/admin/src/shared/api/error.ts —
// у этого пакета нет понятия аутентификации (публичный API виджета никогда не возвращает
// AuthApiError) и нет общего singleton i18n, на который можно откатиться, поэтому
// строка общей ошибки передаётся вызывающей стороной, а не читается из
// глобального `i18n.t()`.
export function extractErrorMessage(error: unknown, t: TFunction): string {
  if (error instanceof ApiError) {
    const body = error.body as Record<string, string | string[]> | undefined
    const detail = firstMessage(body?.detail)
    if (detail) return detail

    if (body && typeof body === 'object') {
      for (const value of Object.values(body)) {
        const message = firstMessage(value)
        if (message) return message
      }
    }
  }
  return t('common.genericError')
}
