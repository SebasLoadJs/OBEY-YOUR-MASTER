export interface AuthUser {
  id: string;
  username: string;
  globalName: string | null;
  avatarUrl: string | null;
}

export interface GuildSummary {
  id: string;
  name: string;
  iconUrl: string | null;
  memberCount?: number | null;
  present?: boolean;
  areas?: string[] | null;
}

export interface MeResponse {
  user: AuthUser | null;
  guilds?: GuildSummary[];
  isOwner?: boolean;
}

export interface SiteInfo {
  name: string;
  tagline?: string;
  botId?: string;
  inviteUrl?: string;
  supportUrl?: string;
  guilds?: number;
  members?: number;
  commands?: number;
  featuresOff?: string[];
}

export interface TrackItem {
  title: string;
  author: string;
  uri: string | null;
  artworkUrl: string | null;
  length: number;
  elapsed: number;
  sourceName: string;
  requester?: string | null;
}

export interface PlayerSnapshot {
  guildId: string;
  sessionId: string;
  revision: number;
  status: "idle" | "playing" | "paused" | "disconnected";
  active: boolean;
  updatedAt: number;
  voiceChannelId: string | null;
  textChannelId: string | null;
  current: TrackItem | null;
  queue: TrackItem[];
  queueTotal: number;
  paused: boolean;
  volume: number;
  loop: "none" | "track" | "queue";
  playbackId: string | null;
  filters?: string[];
}

export interface LyricsResponse {
  synced: boolean;
  lines: { ms: number; text: string }[];
  plain: string | null;
  source: "lrclib" | null;
}

export interface AudioNodeInfo {
  id: string;
  host: string;
  port: number;
  secure: boolean;
  online: boolean;
  latency?: number | null;
  stats?: {
    players: number;
    playingPlayers: number;
    uptime: number;
    memory?: { used: number; reservable: number; free: number; allocated: number };
    cpu?: { cores: number; systemLoad: number; lavalinkLoad: number };
  } | null;
}

export interface ChannelSummary {
  id: string;
  name: string | null;
  kind: "text" | "voice" | "category" | "forum" | "stage" | "announcement" | "other";
}

export interface RoleSummary {
  id: string;
  name: string;
  color: string;
  position: number;
  managed?: boolean;
}
