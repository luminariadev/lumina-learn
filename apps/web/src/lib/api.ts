// Single HTTP client for lumina-api (/api/v1). Sanctum bearer token, JSON in and out.

export const TOKEN_KEY = 'lumina.token'

const BASE: string = ((import.meta.env.VITE_API_URL as string | undefined) ?? '/api/v1').replace(/\/$/, '')

export class ApiError extends Error {
  status: number
  errors: Record<string, string[]>
  data: unknown

  constructor(status: number, message: string, errors: Record<string, string[]> = {}, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.errors = errors
    this.data = data
  }

  first(field: string): string | undefined {
    return this.errors[field]?.[0]
  }
}

export const tokenStore = {
  get(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY)
    } catch {
      return null
    }
  },
  set(token: string | null): void {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token)
      else localStorage.removeItem(TOKEN_KEY)
    } catch {
      // Storage can be unavailable (private mode); the session then lives in memory only.
    }
  },
}

type Body = Record<string, unknown> | FormData | undefined

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function authHeaders(): Headers {
  const headers = new Headers({ Accept: 'application/json' })
  const token = tokenStore.get()
  if (token) headers.set('Authorization', `Bearer ${token}`)
  return headers
}

async function toError(res: Response): Promise<ApiError> {
  const data: unknown = res.headers.get('content-type')?.includes('application/json')
    ? await res.json().catch(() => null)
    : null

  if (res.status === 401) {
    tokenStore.set(null)
    window.dispatchEvent(new Event('lumina:unauthorized'))
  }

  const message =
    isRecord(data) && typeof data.message === 'string'
      ? data.message
      : isRecord(data) && typeof data.error === 'string'
        ? data.error
        : `Request failed (${res.status})`
  const errors = isRecord(data) && isRecord(data.errors) ? (data.errors as Record<string, string[]>) : {}

  return new ApiError(res.status, message, errors, data)
}

async function request<T>(method: string, path: string, body?: Body): Promise<T> {
  const headers = authHeaders()
  let payload: BodyInit | undefined

  if (body instanceof FormData) {
    payload = body
  } else if (body !== undefined) {
    headers.set('Content-Type', 'application/json')
    payload = JSON.stringify(body)
  }

  const res = await fetch(`${BASE}${path}`, { method, headers, body: payload })

  if (!res.ok) throw await toError(res)
  if (res.status === 204) return undefined as T

  return (await res.json()) as T
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: Body) => request<T>('POST', path, body),
  put: <T>(path: string, body?: Body) => request<T>('PUT', path, body),
  patch: <T>(path: string, body?: Body) => request<T>('PATCH', path, body),
  delete: <T = void>(path: string) => request<T>('DELETE', path),
}

/** Builds a query string, skipping empty values. */
export function qs(params: Record<string, string | number | boolean | null | undefined>): string {
  const search = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue
    search.set(key, String(value))
  }
  const out = search.toString()
  return out ? `?${out}` : ''
}

export function filenameFromDisposition(header: string | null, fallback: string): string {
  if (!header) return fallback
  const star = /filename\*=UTF-8''([^;]+)/i.exec(header)
  if (star?.[1]) return decodeURIComponent(star[1])
  const plain = /filename="?([^";]+)"?/i.exec(header)
  return plain?.[1] ?? fallback
}

/** Downloads a protected file (material or submission) with the bearer token. */
export async function downloadFile(apiPath: string, fallbackName: string): Promise<void> {
  const path = apiPath.startsWith('/api/v1') ? apiPath.slice('/api/v1'.length) : apiPath
  const res = await fetch(`${BASE}${path}`, { headers: authHeaders() })
  if (!res.ok) throw await toError(res)

  const blob = await res.blob()
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filenameFromDisposition(res.headers.get('content-disposition'), fallbackName)
  document.body.appendChild(link)
  link.click()
  link.remove()
  URL.revokeObjectURL(url)
}
