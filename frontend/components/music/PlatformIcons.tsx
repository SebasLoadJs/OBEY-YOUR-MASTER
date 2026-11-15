import type { SearchSource } from '../../lib/types'

/**
 * Clean monochrome brand icons (Kennyy-inspired, inherits `currentColor` so
 * active items tint smoothly in rose/pink and inactive items stay subtle zinc).
 */
export function SpotifyIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 1.75A10.25 10.25 0 1 0 22.25 12 10.26 10.26 0 0 0 12 1.75Zm4.7 14.78a.64.64 0 0 1-.88.21c-2.4-1.47-5.43-1.8-9-.99a.64.64 0 0 1-.28-1.25c3.9-.89 7.25-.51 9.95 1.14.3.18.4.58.21.89Zm1.25-2.79a.8.8 0 0 1-1.1.26c-2.75-1.69-6.95-2.18-10.2-1.19a.8.8 0 0 1-.47-1.53c3.72-1.13 8.35-.58 11.51 1.36.38.23.5.72.26 1.1Zm.11-2.9c-3.3-1.96-8.75-2.14-11.9-1.18a.96.96 0 1 1-.56-1.84c3.62-1.1 9.64-.89 13.45 1.37a.96.96 0 0 1-.99 1.65Z" />
    </svg>
  )
}

export function YouTubeMusicIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2Zm0 16.2a6.2 6.2 0 1 1 6.2-6.2 6.2 6.2 0 0 1-6.2 6.2Z" />
      <path d="M12 7a5 5 0 1 0 5 5 5 5 0 0 0-5-5Zm-1.7 7.6V9.4L14.9 12l-4.6 2.6Z" />
    </svg>
  )
}

export function YouTubeIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46a2.75 2.75 0 0 0-1.94 1.95A28.7 28.7 0 0 0 2 12a28.7 28.7 0 0 0 .42 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.7 28.7 0 0 0 22 12a28.7 28.7 0 0 0-.42-4.81ZM10 15.05V8.95L15.27 12 10 15.05Z" />
    </svg>
  )
}

export function AppleMusicIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M18.5 3.6a.9.9 0 0 0-.96-.2L8.9 5.33a.95.95 0 0 0-.74.93v8.8a3.1 3.1 0 0 0-1.46-.35c-1.7 0-3.05 1.15-3.05 2.65 0 1.5 1.35 2.64 3.05 2.64 1.75 0 2.96-1.15 2.96-2.85V10.1l7.44-1.66v5.28a3.1 3.1 0 0 0-1.46-.35c-1.7 0-3.05 1.15-3.05 2.65 0 1.5 1.35 2.64 3.05 2.64 1.75 0 2.96-1.15 2.96-2.85V4.45a.9.9 0 0 0-.1-.85Z" />
    </svg>
  )
}

export function DeezerIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <rect x="3" y="8" width="2.2" height="5.5" rx="1.1" />
      <rect x="6.5" y="5.2" width="2.2" height="10.2" rx="1.1" />
      <rect x="10" y="6.8" width="2.2" height="11.8" rx="1.1" />
      <rect x="13.5" y="6.8" width="2.2" height="11.8" rx="1.1" />
      <rect x="17" y="5.2" width="2.2" height="10.2" rx="1.1" />
      <rect x="20.5" y="8" width="2.2" height="5.5" rx="1.1" />
    </svg>
  )
}

export function SoundCloudIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <path d="M11.6 17.5h6.7a2.9 2.9 0 0 0 .35-5.78 4.5 4.5 0 0 0-8.65-1 2.6 2.6 0 0 0-1.58-.52A2.52 2.52 0 0 0 5.9 12.7v4.8h5.7Zm-8.2-4.2a.85.85 0 0 0-.85.85v2.5a.85.85 0 0 0 1.7 0v-2.5a.85.85 0 0 0-.85-.85Zm2.2-1.4a.85.85 0 0 0-.85.85v3.9a.85.85 0 0 0 1.7 0v-3.9a.85.85 0 0 0-.85-.85Z" />
    </svg>
  )
}

export function QobuzIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <text
        x="12"
        y="15.5"
        textAnchor="middle"
        fill="currentColor"
        fontSize="10.5"
        fontWeight="700"
        fontFamily="system-ui, -apple-system, sans-serif"
        letterSpacing="-0.5"
      >
        qbz
      </text>
    </svg>
  )
}

export function AllPlatformsIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="currentColor">
      <rect x="4" y="9" width="2.6" height="6" rx="1.3" />
      <rect x="10.7" y="4.5" width="2.6" height="15" rx="1.3" />
      <rect x="17.4" y="7" width="2.6" height="10" rx="1.3" />
    </svg>
  )
}

export function PlatformIcon({
  source,
  className = 'h-4 w-4',
}: {
  source: SearchSource | string
  className?: string
}) {
  const key = String(source || '').toLowerCase()
  if (key.includes('spotify')) return <SpotifyIcon className={className} />
  if (key.includes('ytmusic') || key.includes('youtube_music') || key.includes('youtubemusic')) {
    return <YouTubeMusicIcon className={className} />
  }
  if (key.includes('youtube')) return <YouTubeIcon className={className} />
  if (key.includes('apple')) return <AppleMusicIcon className={className} />
  if (key.includes('deezer')) return <DeezerIcon className={className} />
  if (key.includes('soundcloud')) return <SoundCloudIcon className={className} />
  if (key.includes('qobuz')) return <QobuzIcon className={className} />
  return <AllPlatformsIcon className={className} />
}
