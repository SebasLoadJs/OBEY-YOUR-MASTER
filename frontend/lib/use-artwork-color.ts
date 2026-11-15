'use client'

import { useEffect, useState } from 'react'

const DEFAULT_RGB = '244, 63, 94'

function hashFallbackRgb(input: string): string {
  let hash = 0
  for (let i = 0; i < input.length; i++) {
    hash = (hash * 31 + input.charCodeAt(i)) | 0
  }
  const h = Math.abs(hash) % 360
  const s = 0.68
  const l = 0.52
  const c = (1 - Math.abs(2 * l - 1)) * s
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1))
  const m = l - c / 2
  let r = 0
  let g = 0
  let b = 0
  if (h < 60) [r, g, b] = [c, x, 0]
  else if (h < 120) [r, g, b] = [x, c, 0]
  else if (h < 180) [r, g, b] = [0, c, x]
  else if (h < 240) [r, g, b] = [0, x, c]
  else if (h < 300) [r, g, b] = [x, 0, c]
  else [r, g, b] = [c, 0, x]
  return `${Math.round((r + m) * 255)}, ${Math.round((g + m) * 255)}, ${Math.round((b + m) * 255)}`
}

export function useArtworkColor(imageUrl: string | null | undefined): string {
  const [rgb, setRgb] = useState<string>(DEFAULT_RGB)

  useEffect(() => {
    if (!imageUrl) {
      setRgb(DEFAULT_RGB)
      return
    }
    let cancelled = false
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => {
      if (cancelled) return
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 16
        canvas.height = 16
        const ctx = canvas.getContext('2d')
        if (!ctx) {
          setRgb(hashFallbackRgb(imageUrl))
          return
        }
        ctx.drawImage(img, 0, 0, 16, 16)
        const { data } = ctx.getImageData(0, 0, 16, 16)
        let rSum = 0
        let gSum = 0
        let bSum = 0
        let weightSum = 0

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i]
          const g = data[i + 1]
          const b = data[i + 2]
          const max = Math.max(r, g, b)
          const min = Math.min(r, g, b)
          const sat = max === 0 ? 0 : (max - min) / max
          const lum = (r + g + b) / 3
          if (lum < 25 || lum > 235) continue
          const weight = 0.35 + sat * 1.65
          rSum += r * weight
          gSum += g * weight
          bSum += b * weight
          weightSum += weight
        }

        if (weightSum > 0) {
          setRgb(
            `${Math.round(rSum / weightSum)}, ${Math.round(gSum / weightSum)}, ${Math.round(bSum / weightSum)}`,
          )
        } else {
          setRgb(hashFallbackRgb(imageUrl))
        }
      } catch {
        setRgb(hashFallbackRgb(imageUrl))
      }
    }
    img.onerror = () => {
      if (!cancelled) setRgb(hashFallbackRgb(imageUrl))
    }
    img.src = imageUrl

    return () => {
      cancelled = true
    }
  }, [imageUrl])

  return rgb
}
