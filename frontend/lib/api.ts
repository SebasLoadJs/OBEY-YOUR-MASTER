export class ApiError extends Error {
  status: number
  code?: string
  data?: unknown

  constructor(message: string, status: number, code?: string, data?: unknown) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.data = data
  }
}

type RequestOptions = Omit<RequestInit, 'body'> & {
  body?: unknown
  csrfToken?: string
}

export async function request<T = unknown>(url: string, options: RequestOptions = {}): Promise<T> {
  const { body, csrfToken, headers: customHeaders, method = 'GET', ...rest } = options
  const upperMethod = method.toUpperCase()
  const headers = new Headers(customHeaders)

  if (body !== undefined && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json')
  }
  if (csrfToken && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(upperMethod)) {
    headers.set('x-csrf-token', csrfToken)
  }

  const response = await fetch(url, {
    method: upperMethod,
    credentials: 'include',
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
    ...rest,
  })

  const contentType = response.headers.get('content-type') || ''
  const payload = contentType.includes('application/json')
    ? await response.json().catch(() => null)
    : await response.text().catch(() => null)

  if (!response.ok) {
    const record = payload && typeof payload === 'object' ? (payload as Record<string, unknown>) : null
    const code = typeof record?.error === 'string' ? record.error : undefined
    throw new ApiError(code || `HTTP ${response.status}`, response.status, code, payload)
  }

  return payload as T
}

export function safeImageUrl(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  if (!trimmed || trimmed.length > 2048) return null
  if (trimmed.startsWith('/')) return trimmed
  try {
    const parsed = new URL(trimmed)
    return parsed.protocol === 'https:' || parsed.protocol === 'http:' ? parsed.toString() : null
  } catch {
    return null
  }
}

export function formatDuration(ms?: number | null, isStream?: boolean): string {
  if (isStream) return 'EN VIVO'
  if (typeof ms !== 'number' || !Number.isFinite(ms) || ms <= 0) return '0:00'
  const totalSeconds = Math.floor(ms / 1000)
  const hours = Math.floor(totalSeconds / 3600)
  const minutes = Math.floor((totalSeconds % 3600) / 60)
  const seconds = totalSeconds % 60
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`
}

const SOURCE_NAMES: Record<string, string> = {
  spotify: 'Spotify',
  applemusic: 'Apple Music',
  ytmusic: 'YT Music',
  youtube: 'YouTube',
  http: 'Radio',
  soundcloud: 'SoundCloud',
}

export function formatSourceName(source?: string | null): string {
  const key = String(source || '').trim().toLowerCase()
  if (!key || key === 'unknown') return 'Audio'
  return SOURCE_NAMES[key] || key.charAt(0).toUpperCase() + key.slice(1)
}
