export type AuthUser = {
  id: string
  name: string
  avatarUrl: string | null
}

export type GuildSummary = {
  id: string
  name: string
  iconUrl: string | null
  memberCount: number | null
}

export type PanelContext = {
  user: AuthUser
  guilds: GuildSummary[]
  csrfToken: string
}

export type Track = {
  type?: string
  pos?: number
  title: string
  author: string
  uri: string | null
  artworkUrl: string | null
  length: number
  elapsed: number
  requester?: string
  sourceName: string
  albumName?: string | null
  albumUrl?: string | null
  artistUrl?: string | null
  releaseDate?: string | null
  isrc?: string | null
  identifier?: string | null
  isStream?: boolean
  isSeekable?: boolean
}

export type NodeView = {
  id?: string
  name?: string
  connected?: boolean
  ready?: boolean
  ping?: number
  players?: number
}

export type LoopMode = 'none' | 'track' | 'queue'

export type PlayerState = {
  guildId?: string
  node?: NodeView | null
  active: boolean
  status?: 'idle' | 'connecting' | 'playing' | 'paused' | 'disconnected' | string
  sessionId?: string
  playbackId?: string
  revision?: number
  volume?: number
  updatedAt?: number
  paused?: boolean
  playbackRate?: number
  clockRunning?: boolean
  loop?: LoopMode
  autoplay?: boolean
  radioMode?: boolean
  shuffle?: boolean
  filter?: string
  voiceChannelId?: string | null
  textChannelId?: string | null
  current?: Track | null
  queue?: Track[]
  queueTotal?: number
  history?: Track[]
}

export type VoiceChannel = {
  id: string
  name: string
  members: number
}

export type SearchKind = 'all' | 'tracks' | 'albums' | 'artists' | 'artist'
export type SearchSource = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube'

export type SearchAlbum = {
  title: string
  author?: string
  uri: string
  artworkUrl?: string | null
  trackCount?: number
  sourceName?: string
  releaseDate?: string | null
}

export type SearchArtist = {
  name?: string
  title?: string
  uri?: string
  artworkUrl?: string | null
  followers?: number | null
  sourceName?: string
}

export type SearchResponse = {
  results?: Track[]
  tracks?: Track[]
  albums?: SearchAlbum[]
  artists?: SearchArtist[]
  preferredTab?: 'tracks' | 'albums' | 'artists'
  statuses?: Record<string, string>
  issues?: Record<string, { reason?: string }>
  source?: string
  kind?: string
  query?: string
  error?: string
  reason?: string
}

export type LyricLine = {
  ms: number
  text: string
}

export type LyricsResponse = {
  status: 'idle' | 'stream' | 'unavailable' | 'track_changed' | 'missing' | 'ready'
  guildId?: string
  mode?: 'synced' | 'plain'
  text?: string
  lines?: LyricLine[]
  title?: string
  author?: string
  elapsed?: number
  paused?: boolean
}

export type UserPlaylist = {
  _id?: string
  id?: string
  name: string
  trackCount?: number
  tracks?: Track[]
  updatedAt?: string
}

export type LibrarySnapshot = {
  liked: Track[]
  playlists: UserPlaylist[]
  recent: Track[]
  topTracks: Track[]
  topUsers: Array<{ userId: string; username?: string; plays: number }>
}

export type PublicHealth = {
  status: 'ok' | 'degraded' | string
  database?: boolean
  music?: boolean
  uptime?: number
}

export type PublicStats = {
  guilds?: number
  users?: number
  channels?: number
  players?: number
  uptime?: number
  ping?: number
}
