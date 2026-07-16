export interface HttpClientConfig {
  baseUrl: string
  getAccessToken?: () => string | null | undefined
  getLanguage?: () => string | null | undefined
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

  constructor(status: number, body: unknown) {
    super(`API request failed with status ${status}`)
    this.status = status
    this.body = body
  }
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
  if (options.body && !headers.has('Content-Type') && !(options.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json')
  }
  return fetch(`${config.baseUrl}${url}`, { ...options, headers })
}

export async function httpClient<T>(url: string, options: RequestInit = {}): Promise<T> {
  let response = await performRequest(url, options)

  if (response.status === 401) {
    const newToken = config.refreshAccessToken ? await config.refreshAccessToken() : null
    if (newToken) {
      response = await performRequest(url, options)
    }
    if (response.status === 401) {
      config.onAuthFailure?.()
    }
  }

  if (!response.ok) {
    const body = await response.json().catch(() => undefined)
    throw new ApiError(response.status, body)
  }

  if (response.status === 204) {
    return undefined as T
  }
  return response.json() as Promise<T>
}
