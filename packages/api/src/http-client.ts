export interface HttpClientConfig {
  baseUrl: string
  getAccessToken?: () => string | null | undefined
  getLanguage?: () => string | null | undefined
  getActAsUserId?: () => number | string | null | undefined
  refreshAccessToken?: () => Promise<string | null>
  onAuthFailure?: () => void
}

let config: HttpClientConfig = { baseUrl: '' }

export function configureHttpClient(next: HttpClientConfig): void {
  config = next
}

export class ApiError extends Error {
  status: number
  body: unknown
  // Seconds from a `Retry-After` response header (DRF sets this automatically
  // for throttled/429 responses) — undefined when the response didn't send one.
  retryAfterSeconds?: number

  constructor(status: number, body: unknown, retryAfterSeconds?: number) {
    super(`API request failed with status ${status}`)
    this.status = status
    this.body = body
    this.retryAfterSeconds = retryAfterSeconds
  }
}

function parseRetryAfter(response: Response): number | undefined {
  const header = response.headers.get('Retry-After')
  if (!header) return undefined
  const seconds = Number(header)
  return Number.isFinite(seconds) ? seconds : undefined
}

async function performRequest(url: string, options: RequestInit): Promise<Response> {
  const token = config.getAccessToken?.()
  const headers = new Headers(options.headers)
  if (token) {
    headers.set('Authorization', `Bearer ${token}`)
  }
  const language = config.getLanguage?.()
  if (language) {
    headers.set('Accept-Language', language)
  }
  const actAsUserId = config.getActAsUserId?.()
  // /users/me/* always targets the real authenticated user (identity, password,
  // avatar, ...) — it must never be re-scoped to the acted-as owner, otherwise
  // "who am I" flips to the acted-as user and the superuser loses the ability
  // to tell/clear the act-as state (is_superuser would read false).
  if (actAsUserId && !url.includes('/users/me/')) {
    headers.set('X-Act-As-User', String(actAsUserId))
  }
  if (options.body && !headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  // credentials: 'include' — the refresh token now lives in an httpOnly
  // cookie (see accounts/cookies.py on the backend); without this the
  // browser won't send it on cross-port dev requests or accept the
  // Set-Cookie from login/refresh responses.
  //
  // /api/widget/* is the public guest-booking API, meant to be embedded on
  // arbitrary third-party hotel websites — it deliberately answers with
  // Access-Control-Allow-Origin: * (no Allow-Credentials), since it can't
  // know every embedding domain in advance. A credentialed fetch against a
  // wildcard-origin CORS response is rejected outright by the browser, so
  // credentials must stay omitted for this prefix or every widget request
  // fails as an opaque "Failed to fetch".
  const isPublicWidgetRequest = url.startsWith('/api/widget/')
  return fetch(`${config.baseUrl}${url}`, {
    ...options,
    headers,
    credentials: isPublicWidgetRequest ? 'omit' : 'include',
  })
}

// Shared across all concurrent 401s so a page firing several requests at
// once (e.g. a dashboard) triggers exactly one refresh instead of racing —
// with ROTATE_REFRESH_TOKENS+BLACKLIST_AFTER_ROTATION on the backend, only
// the first refresh call would actually succeed; every other one would hit
// an already-blacklisted refresh and wrongly log the user out mid-session.
let refreshPromise: Promise<string | null> | null = null

async function requestWithRefresh(url: string, options: RequestInit): Promise<Response> {
  let response = await performRequest(url, options)

  if (response.status === 401) {
    if (!refreshPromise) {
      refreshPromise = (config.refreshAccessToken ? config.refreshAccessToken() : Promise.resolve(null)).finally(
        () => {
          refreshPromise = null
        },
      )
    }
    const newToken = await refreshPromise
    if (newToken) {
      response = await performRequest(url, options)
    }
    if (response.status === 401) {
      config.onAuthFailure?.()
    }
  }

  return response
}

export async function httpClient<T>(url: string, options: RequestInit = {}): Promise<T> {
  const response = await requestWithRefresh(url, options)

  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new ApiError(response.status, body, parseRetryAfter(response))
  }

  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}

// For endpoints that return a file (e.g. CSV export) instead of JSON — same
// auth/act-as/refresh handling as httpClient, but hands back a Blob so the
// caller can trigger a browser download instead of parsing a response body
// that was never JSON to begin with.
export async function httpClientBlob(url: string, options: RequestInit = {}): Promise<Blob> {
  const response = await requestWithRefresh(url, options)

  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new ApiError(response.status, body, parseRetryAfter(response))
  }

  return response.blob()
}
