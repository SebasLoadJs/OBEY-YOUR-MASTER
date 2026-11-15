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
  playing?: boolean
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
  requesterAvatar?: string | null
  sourceName: string
  albumName?: string | null
  albumUrl?: string | null
  artistUrl?: string | null
  releaseDate?: string | null
  isrc?: string | null
  identifier?: string | null
  isStream?: boolean
  isSeekable?: boolean
  canvasUrl?: string | null
}

export type NodeView = {
  id?: string
  name?: string
  label?: string
  connected?: boolean
  ready?: boolean
  ping?: number
  players?: number
  preferenceId?: string
  currentId?: string
  nodes?: AudioNodePublic[]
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
export type SearchSource = 'auto' | 'spotify' | 'applemusic' | 'ytmusic' | 'youtube' | 'deezer' | 'soundcloud' | 'qobuz'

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

export type LyricWord = {
  ms: number
  duration?: number
  text: string
}

export type LyricLine = {
  ms: number
  duration?: number
  text: string
  words?: LyricWord[]
}

export type LyricsResponse = {
  status: 'idle' | 'stream' | 'unavailable' | 'track_changed' | 'missing' | 'ready'
  guildId?: string
  mode?: 'synced' | 'plain'
  source?: string
  text?: string
  lines?: LyricLine[]
  title?: string
  author?: string
  elapsed?: number
  updatedAt?: number
  paused?: boolean
  playbackRate?: number
  clockRunning?: boolean
  revision?: number
}

export type UserPlaylist = {
  _id?: string
  id?: string
  name: string
  automatic?: boolean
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

export type DiscoverGenre = {
  id: string
  name: string
  artworkUrl?: string | null
}

export type DiscoverCatalog = {
  genreId: string
  tracks: Track[]
  albums: SearchAlbum[]
  artists: SearchArtist[]
  genres: DiscoverGenre[]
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

export type AudioNodePublic = {
  id?: string
  label?: string
  name?: string
  status?: 'online' | 'disabled' | 'connecting' | 'offline' | string
  version?: string | null
  connected?: boolean
  ready?: boolean
  ping?: number | null
  players?: number | null
  playingPlayers?: number | null
  cpuLoad?: number | null
  memoryMb?: number | null
  uptime?: number | null
  penalties?: number | null
}

export type PublicBotHealth = {
  ok: boolean
  ready: boolean
  guilds: number
  users?: number
  players?: number
  uptimeSeconds: number
  botId?: string | null
  botName: string
  avatarUrl?: string | null
  pingMs: number | null
  database: boolean
  commandsCount: number
  slashRootsCount?: number
  audioNodes?: AudioNodePublic[]
  supportServer?: string
  githubUrl?: string
  inviteUrl?: string | null
}
