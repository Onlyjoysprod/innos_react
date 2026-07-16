const API_BASE_URL = import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:8000'

export interface LoginPayload {
  username: string
  password: string
}

export interface TokenPair {
  access: string
  refresh: string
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

export function login(payload: LoginPayload): Promise<TokenPair> {
  return fetch(`${API_BASE_URL}/api/v1/token/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  }).then((response) => parseJsonOrThrow<TokenPair>(response))
}

export function refreshTokenRequest(refresh: string): Promise<TokenPair> {
  return fetch(`${API_BASE_URL}/api/v1/token/refresh/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refresh }),
  }).then((response) => parseJsonOrThrow<TokenPair>(response))
}

export function logoutRequest(accessToken: string, refresh: string): Promise<void> {
  return fetch(`${API_BASE_URL}/api/v1/logout/`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${accessToken}`,
    },
    body: JSON.stringify({ refresh }),
  }).then((response) => parseJsonOrThrow<void>(response))
}
