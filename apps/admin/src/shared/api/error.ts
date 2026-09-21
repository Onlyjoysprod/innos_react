import { ApiError } from '@innos/api'
import i18n from '../../app/i18n'
import { AuthApiError } from '../../features/auth/api'

function firstMessage(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined
  return Array.isArray(value) ? value[0] : value
}

export function extractErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError || error instanceof ApiError) {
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
  return i18n.t('common.genericError')
}

// Общий обработчик исключений на бэкенде добавляет поле `retry_after` (в секундах)
// в тело любого ответа с ограничением частоты запросов — здесь оно читается
// универсально, с откатом на заголовок ответа Retry-After
// (ApiError.retryAfterSeconds) на редкий случай, когда в теле его нет.
export function extractRetryAfterSeconds(error: unknown): number | undefined {
  if (error instanceof ApiError) {
    const body = error.body as Record<string, unknown> | undefined
    if (typeof body?.retry_after === 'number') return body.retry_after
    return error.retryAfterSeconds
  }
  return undefined
}
