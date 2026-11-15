import type { SearchSource } from '../../lib/types'

export function SpotifyIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <circle cx="12" cy="12" r="10.5" fill="#1ED760" />
      <path
        d="M7.1 9.55c3.1-.92 7.25-.62 10.15 1.12a.78.78 0 0 1-.8 1.34c-2.55-1.52-6.25-1.78-8.95-.97a.78.78 0 1 1-.4-1.49Zm.78 2.95c2.55-.76 5.98-.5 8.38.96a.68.68 0 0 1-.7 1.16c-2.12-1.28-5.15-1.5-7.35-.83a.68.68 0 0 1-.33-1.29Zm.72 2.82c2.04-.6 4.72-.4 6.62.76a.58.58 0 1 1-.6.99c-1.66-1.01-3.98-1.18-5.7-.67a.58.58 0 0 1-.32-1.08Z"
        fill="#050505"
      />
    </svg>
  )
}

export function YouTubeMusicIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <circle cx="12" cy="12" r="10.5" fill="#FF0033" />
      <circle cx="12" cy="12" r="6.35" stroke="#FFFFFF" strokeWidth="1.25" strokeOpacity="0.92" />
      <path d="M10.15 8.85 15.65 12l-5.5 3.15V8.85Z" fill="#FFFFFF" />
    </svg>
  )
}

export function YouTubeIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="2" y="5" width="20" height="14" rx="4.2" fill="#FF0000" />
      <path d="M10 9.15 15.5 12 10 14.85V9.15Z" fill="#FFFFFF" />
    </svg>
  )
}

export function AppleMusicIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="2" y="2" width="20" height="20" rx="5.2" fill="#FA243C" />
      <path
        d="M16.15 6.45c0-.32-.27-.56-.62-.49l-5.85 1.15c-.26.05-.43.25-.43.52v6.68a2.35 2.35 0 0 0-1.05-.22c-1.18 0-2.1 0.8-2.1 1.88 0 1.07.92 1.88 2.1 1.88 1.24 0 2.08-.84 2.08-2.05V10.4l4.84-.95v3.94a2.35 2.35 0 0 0-1.05-.22c-1.18 0-2.1.8-2.1 1.88 0 1.07.92 1.88 2.1 1.88 1.24 0 2.08-.84 2.08-2.05V6.45Z"
        fill="#FFFFFF"
      />
    </svg>
  )
}

export function DeezerIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="2" y="2" width="20" height="20" rx="5.2" fill="#A238FF" />
      <path
        d="M6.5 14.8v1.6M9.2 12.2v4.2M12 9.4v7M14.8 11.4v5M17.5 13.4v3"
        stroke="#FFFFFF"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function SoundCloudIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="2" y="2" width="20" height="20" rx="5.2" fill="#FF5500" />
      <path
        d="M11.6 15.8h4.9a2.1 2.1 0 0 0 .25-4.18 3.25 3.25 0 0 0-6.25-.72 1.9 1.9 0 0 0-1.15-.38c-.98 0-1.78.8-1.78 1.78v3.5h4.03Z"
        fill="#FFFFFF"
      />
      <path d="M5.6 12.4v3.4M7.3 11.2v4.6" stroke="#FFFFFF" strokeWidth="1.35" strokeLinecap="round" />
    </svg>
  )
}

export function QobuzIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <circle cx="12" cy="12" r="10.2" fill="#18181B" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="1.2" />
      <circle cx="12" cy="12" r="5.2" stroke="#FFFFFF" strokeWidth="2" />
      <path d="m14.8 14.8 3.1 3.1" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
    </svg>
  )
}

export function AllPlatformsIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} aria-hidden fill="none">
      <rect x="2" y="2" width="20" height="20" rx="5.5" fill="#0B0B0E" stroke="#3F3F46" strokeWidth="1.2" />
      <rect x="6.5" y="10" width="2.1" height="4.5" rx="1.05" fill="#F43F5E" />
      <rect x="10.95" y="6.8" width="2.1" height="10.6" rx="1.05" fill="#FFFFFF" />
      <rect x="15.4" y="8.8" width="2.1" height="6.8" rx="1.05" fill="#F43F5E" />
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
  switch (source?.toLowerCase()) {
    case 'spotify':
      return <SpotifyIcon className={className} />
    case 'ytmusic':
    case 'youtubemusic':
      return <YouTubeMusicIcon className={className} />
    case 'youtube':
    case 'ytdlp':
      return <YouTubeIcon className={className} />
    case 'applemusic':
      return <AppleMusicIcon className={className} />
    case 'deezer':
      return <DeezerIcon className={className} />
    case 'soundcloud':
      return <SoundCloudIcon className={className} />
    case 'qobuz':
      return <QobuzIcon className={className} />
    default:
      return <AllPlatformsIcon className={className} />
  }
}
