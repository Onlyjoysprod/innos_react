import { API_BASE_URL } from '../../app/apiBaseUrl'

export interface LoginPayload {
  username: string
  password: string
  remember_me?: boolean
}

export interface AccessTokenResponse {
  access: string
}

export class AuthApiError extends Error {
  status: number
  body: unknown

  constructor(status: number, body: unknown) {
    super('Auth request failed')
    this.status = status
    this.body = body
  }
}

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const body = await response.json().catch(() => undefined)
  if (!response.ok) {
    throw new AuthApiError(response.status, body)
  }
  return body as T
}

export function login(payload: LoginPayload): Promise<AccessTokenResponse> {
  return fetch(`${API_BASE_URL}/api/v1/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    credentials: 'include', // принимает httpOnly cookie refresh_token, которую ставит backend
    body: JSON.stringify(payload),
  }).then((response) => parseJsonOrThrow<AccessTokenResponse>(response))
}

// refresh читается из httpOnly cookie на стороне сервера — тела нет, передавать
// нечего. Вызывается при загрузке приложения (см. app/api-config.ts) и
// http-клиентом при каждом 401 ответе на запрос.
export function refreshTokenRequest(): Promise<AccessTokenResponse> {
  return fetch(`${API_BASE_URL}/api/v1/token/refresh/`, {
    method: 'POST',
    credentials: 'include',
  }).then((response) => parseJsonOrThrow<AccessTokenResponse>(response))
}

// Всё ещё требует access token (LogoutView требует IsAuthenticated) — то, что
// refresh попадает в blacklist, читается из cookie на стороне сервера, тела нет.
export function logoutRequest(accessToken: string): Promise<void> {
  return fetch(`${API_BASE_URL}/api/v1/logout/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
  }).then((response) => parseJsonOrThrow<void>(response))
}
