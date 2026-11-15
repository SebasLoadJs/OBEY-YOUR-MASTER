'use client'

import { request } from './api'

type Entry<T> = {
  value: T
  fetchedAt: number
}

const store = new Map<string, Entry<unknown>>()
const inFlight = new Map<string, Promise<unknown>>()

export function getPanelCache<T>(key: string, maxAgeMs = 30000): T | null {
  const entry = store.get(key)
  if (!entry) return null
  if (Date.now() - entry.fetchedAt > maxAgeMs) return null
  return entry.value as T
}

export function setPanelCache<T>(key: string, value: T): T {
  store.set(key, { value, fetchedAt: Date.now() })
  return value
}

export function invalidatePanelCache(prefix: string): void {
  for (const key of store.keys()) {
    if (key.startsWith(prefix)) store.delete(key)
  }
}

export async function cachedRequest<T>(
  key: string,
  path: string,
  options: { maxAgeMs?: number; force?: boolean } = {}
): Promise<T> {
  const maxAgeMs = options.maxAgeMs ?? 25000
  if (!options.force) {
    const cached = getPanelCache<T>(key, maxAgeMs)
    if (cached !== null) return cached
    const pending = inFlight.get(key)
    if (pending) return pending as Promise<T>
  }

  const job = request<T>(path)
    .then(data => {
      setPanelCache(key, data)
      return data
    })
    .finally(() => {
      if (inFlight.get(key) === job) inFlight.delete(key)
    })

  inFlight.set(key, job)
  return job
}
