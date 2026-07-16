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
