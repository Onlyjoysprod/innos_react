import { ApiError } from '@innos/api'
import type { TFunction } from 'i18next'

function firstMessage(value: string | string[] | undefined): string | undefined {
  if (!value) return undefined
  return Array.isArray(value) ? value[0] : value
}

// Trimmed port of apps/admin/src/shared/api/error.ts's extractErrorMessage —
// this package has no auth concept (the public widget API never returns
// AuthApiError), and no ambient i18n singleton to fall back to, so the
// generic-error string is passed in by the caller instead of read from a
// global `i18n.t()`.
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
