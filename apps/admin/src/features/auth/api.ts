const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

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
    credentials: 'include', // accepts the refresh_token httpOnly cookie the backend sets
    body: JSON.stringify(payload),
  }).then((response) => parseJsonOrThrow<AccessTokenResponse>(response))
}

// refresh is read from the httpOnly cookie server-side — no body, nothing to
// pass in. Called on app boot (see app/api-config.ts) and by the http client
// whenever a request 401s.
export function refreshTokenRequest(): Promise<AccessTokenResponse> {
  return fetch(`${API_BASE_URL}/api/v1/token/refresh/`, {
    method: 'POST',
    credentials: 'include',
  }).then((response) => parseJsonOrThrow<AccessTokenResponse>(response))
}

// Still needs the access token (LogoutView requires IsAuthenticated) — the
// refresh being blacklisted is read from the cookie server-side, no body.
export function logoutRequest(accessToken: string): Promise<void> {
  return fetch(`${API_BASE_URL}/api/v1/logout/`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${accessToken}` },
    credentials: 'include',
  }).then((response) => parseJsonOrThrow<void>(response))
}
