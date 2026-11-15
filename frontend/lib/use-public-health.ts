'use client'

import { useEffect, useState } from 'react'
import { request } from './api'
import type { PublicBotHealth } from './types'

export const OBEY_LINKS = {
  supportServer: 'https://discord.gg/NaNXXUDsTU',
  github: 'https://github.com/SebasLoadJs',
  invite:
    'https://discord.com/oauth2/authorize?client_id=1460818547193417931&permissions=8&scope=bot%20applications.commands',
} as const

let cachedHealth: PublicBotHealth | null = null

export function usePublicHealth(pollMs = 0) {
  const [health, setHealth] = useState<PublicBotHealth | null>(cachedHealth)
  const [loading, setLoading] = useState(!cachedHealth)

  useEffect(() => {
    let cancelled = false
    const load = () => {
      request<PublicBotHealth>('/api/public/health')
        .then((res) => {
          cachedHealth = res
          if (!cancelled) setHealth(res)
        })
        .catch(() => null)
        .finally(() => {
          if (!cancelled) setLoading(false)
        })
    }
    load()
    if (pollMs > 0) {
      const id = setInterval(load, pollMs)
      return () => {
        cancelled = true
        clearInterval(id)
      }
    }
    return () => {
      cancelled = true
    }
  }, [pollMs])

  return {
    health,
    loading,
    refresh: async () => {
      const res = await request<PublicBotHealth>('/api/public/health')
      cachedHealth = res
      setHealth(res)
      return res
    },
  }
}
