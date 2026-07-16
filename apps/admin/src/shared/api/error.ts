import { AuthApiError } from '../../features/auth/api'

export function extractErrorMessage(error: unknown): string {
  if (error instanceof AuthApiError) {
    const body = error.body as { detail?: string | string[] } | undefined
    if (body?.detail) {
      return Array.isArray(body.detail) ? body.detail[0] : body.detail
    }
  }
  return 'Не удалось выполнить запрос. Попробуйте ещё раз.'
}
