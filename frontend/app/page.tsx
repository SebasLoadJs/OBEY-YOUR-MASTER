'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Activity,
  AudioLines,
  Check,
  ChevronDown,
  Coins,
  Cpu,
  Disc3,
  ExternalLink,
  FolderTree,
  Hammer,
  Hash,
  LayoutDashboard,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  Volume2,
  Vote,
  Zap,
} from 'lucide-react'
import { INVITE_URL, PublicShell, type PublicHealthSnapshot } from '../components/public-shell'
import { Button, StatusBadge } from '../components/ui'
import { useI18n } from '../lib/i18n'

type StatsData = { guilds?: number; users?: number; activePlayers?: number }
type FeaturesData = { topgg?: { enabled: boolean; showOnWeb?: boolean; voteUrl: string | null } }
type NowPlayingTrack = {
  guildName?: string
  title?: string
  author?: string
  thumbnail?: string | null
  requester?: string
}
type CommandOption = { name: string; description: string; type: number; required?: boolean }
type CommandItem = { name: string; description: string; category: string; options: CommandOption[] }

const CANVAS_SHOWCASE = [
  { id: 'rank', labelEs: 'Tarjeta de Rango', labelEn: 'Rank Card', src: '/rankcard.png', captionEs: 'Renderizado dinámico de XP, nivel y ranking en HD.', captionEn: 'Dynamic HD rendering for XP, level and server rank.' },
  { id: 'welcome', labelEs: 'Bienvenida V6', labelEn: 'Welcome V6', src: '/brand/obey_welcome_base.webp', captionEs: 'Canvas V6 oficial con emblema y recorte de avatar.', captionEn: 'Official V6 canvas with custom badge and avatar framing.' },
  { id: 'music', labelEs: 'Música V6', labelEn: 'Music V6', src: '/brand/obey_music_base.webp', captionEs: 'Tarjeta visual de reproducción para Discord y Estudio Web.', captionEn: 'Visual playback canvas for Discord & Web Studio.' },
  { id: 'lb', labelEs: 'Top Comunidad', labelEn: 'Leaderboard', src: '/first_leaderboard.png', captionEs: 'Tabla de clasificación visual de actividad y voz.', captionEn: 'Visual activity & voice leaderboard.' },
] as const

const V6_BADGES = [
  { src: '/brand/badges/obey_badge_crown.png', label: 'Corona V6' },
  { src: '/brand/badges/obey_badge_music.png', label: 'Audio Hi-Fi' },
  { src: '/brand/badges/obey_badge_diamond.png', label: 'Prestigio' },
  { src: '/brand/badges/obey_badge_star.png', label: 'Wild Joker' },
]

const SYSTEM_MODULES = [
  {
    id: 'audio',
    titleEs: 'OBEY Music · NyxLink',
    titleEn: 'OBEY Music · NyxLink',
    tagEs: 'Streaming multi-nodo',
    tagEn: 'Multi-node streaming',
    summaryEs:
      'Motor de reproducción distribuido con failover automático entre nodos, modo 24/7 persistente, autoplay por similitud, letras sincronizadas y 14 filtros en tiempo real.',
    summaryEn:
      'Distributed playback cluster with seamless failover between nodes, persistent 24/7 mode, similarity autoplay, synced lyrics and 14 realtime audio filters.',
    highlightsEs: [
      'Conmutación transparente entre nodos NyxLink sin cortar la cola',
      'Cola sincronizada en tiempo real entre Discord y el estudio web',
      'Biblioteca personal con playlists y Me gusta por usuario',
    ],
    highlightsEn: [
      'Transparent failover between NyxLink nodes without cutting queues',
      'Realtime synced queue between Discord and Web Studio',
      'Personal library with playlists and saved favorites per user',
    ],
    commands: ['/music play', '/247', '/autoplay', '/music filter'],
    icon: AudioLines,
  },
  {
    id: 'cards',
    titleEs: 'Canvas V6 & Identidad',
    titleEn: 'Canvas V6 & Identity',
    tagEs: 'Visuales Wild Joker',
    tagEn: 'Wild Joker Visuals',
    summaryEs:
      'OBEY renderiza tarjetas Canvas V6 de bienvenida, despedida, perfil, subida de nivel y rankings con fondos propios sin paywalls ni marcas de agua genéricas.',
    summaryEn:
      'OBEY renders V6 Canvas cards for welcome, farewell, profiles, level-ups and leaderboards with custom guild artwork without paywalls.',
    highlightsEs: [
      'Fondos subidos por servidor en el módulo Tarjetas Canvas',
      'Previsualización real desde el panel antes de publicar en Discord',
      'Rankings separados por mensajes y minutos en canal de voz',
    ],
    highlightsEn: [
      'Per-server uploaded backgrounds in the Canvas Cards view',
      'Live server-rendered preview inside the panel before publishing',
      'Separate leaderboards for text activity and voice minutes',
    ],
    commands: ['/rank profile', '/rank leaderboard', '/welcome setup'],
    icon: Trophy,
  },
  {
    id: 'panel',
    titleEs: 'Control Center Web',
    titleEn: 'Web Control Center',
    tagEs: 'OAuth2 + Tiempo real',
    tagEn: 'OAuth2 + Realtime',
    summaryEs:
      'Activa escudos AutoMod, cambia el prefijo, configura logs o edita bienvenidas en directo desde un panel limpio autenticado con tu cuenta de Discord.',
    summaryEn:
      'Toggle AutoMod shields, adjust prefix, configure audit logs or edit welcome builders live from a crisp Control Center signed in via Discord.',
    highlightsEs: [
      'Selector de servidor tipo Discord y atajo global Cmd/Ctrl+K',
      'Edición de bienvenida con borrador, vista previa y publicación segura',
      'Cambios persistidos en MongoDB reflejados al instante en el bot',
    ],
    highlightsEn: [
      'Discord-style server switcher & global Cmd/Ctrl+K command palette',
      'Welcome editor with draft diffing, preview and safe publish',
      'Changes persisted in MongoDB reflected immediately in Discord',
    ],
    commands: ['/panel', '/config view', '/logs setup'],
    icon: LayoutDashboard,
  },
  {
    id: 'moderation',
    titleEs: 'Moderación & AutoMod',
    titleEn: 'Moderation & AutoMod',
    tagEs: '7 escudos en vivo',
    tagEn: '7 live shields',
    summaryEs:
      'Protege tu comunidad contra spam, enlaces externos, menciones masivas, mayúsculas, selfbots e invitaciones de Discord con logs por categoría.',
    summaryEn:
      'Protect communities against spam bursts, unauthorized URLs, mass mentions, caps, selfbots and Discord invites with category logs.',
    highlightsEs: [
      '7 protecciones configurables sin editar JSON complejos',
      'Historial de avisos, mutes persistentes y logs detallados',
      'Rutas dedicadas de logs por mensajes, voz, miembros y servidor',
    ],
    highlightsEn: [
      '7 configurable protections without touching complex JSON',
      'Per-user warning history, persistent mutes and audit logs',
      'Dedicated log channels for messages, voice, members and server events',
    ],
    commands: ['/moderation warn', '/moderation mute', '/moderation ban', '/logs'],
    icon: ShieldCheck,
  },
  {
    id: 'economy',
    titleEs: 'Economía, Tienda & Sorteos',
    titleEn: 'Economy, Shop & Giveaways',
    tagEs: 'Nativo en Discord',
    tagEn: 'Discord-native',
    summaryEs:
      'Sistema económico completo con cartera, banco, recompensas diarias, tienda de roles por servidor y sorteos automatizados por slash commands.',
    summaryEn:
      'Complete economy system with wallet, bank, daily rewards, role store and automated giveaways operated through Discord slash commands.',
    highlightsEs: [
      'Operado directamente en Discord para máxima velocidad en canales',
      'Tienda configurable para desbloquear roles con actividad real',
      'Sorteos con requisitos de rol, duración flexible y re-roll',
    ],
    highlightsEn: [
      'Operated directly inside Discord for instant chat responsiveness',
      'Configurable store to unlock server roles through activity',
      'Giveaways with role requirements, flexible duration and reroll',
    ],
    commands: ['/economy balance', '/economy daily', '/giveaway start'],
    icon: Coins,
  },
  {
    id: 'builder',
    titleEs: 'Server Builder',
    titleEn: 'Server Builder',
    tagEs: 'Arquitectura asistida',
    tagEn: 'Assisted architecture',
    summaryEs:
      'Inspecciona la jerarquía exacta de categorías, canales y roles de tu servidor para guardar plantillas reutilizables y puntos de restauración.',
    summaryEn:
      'Inspect live channel hierarchies and roles in your guild to save reusable templates and restore points safely.',
    highlightsEs: [
      'Lectura en vivo de categorías, canales de texto/voz y roles',
      'Captura de plantillas y puntos de restauración por servidor',
      'Integrado con /architect en Discord y el panel web',
    ],
    highlightsEn: [
      'Live inspection of categories, voice/text channels and roles',
      'Snapshot templates and restore points per guild',
      'Synced between /architect on Discord and Web Panel',
    ],
    commands: ['/architect', '/admin setup'],
    icon: Hammer,
  },
] as const

const DEMO_TRACKS = [
  { title: 'Wild Joker · NyxLink Stream', author: 'Cola 24/7 · Modo Autoplay', duration: '03:42', tag: 'AUTOPLAY' },
  { title: 'Audio Filter Studio · Bass + EQ', author: 'Procesamiento en nodo activo', duration: '04:15', tag: '14 FILTROS' },
  { title: 'Sync Queue · Discord ↔ Web', author: 'Control directo desde /panel/', duration: '02:58', tag: 'EN VIVO' },
]

function InteractiveModuleStage({ moduleId, locale }: { moduleId: string; locale: 'es' | 'en' }) {
  const [audioFilter, setAudioFilter] = useState<'Natural' | 'BassBoost' | 'Nightcore' | '8D'>('BassBoost')
  const [canvasSlide, setCanvasSlide] = useState<(typeof CANVAS_SHOWCASE)[number]['id']>('rank')
  const [demoSwitches, setDemoSwitches] = useState({
    antispam: true,
    antiinvites: true,
    welcome: true,
    logs: false,
  })

  if (moduleId === 'audio') {
    return (
      <div className="obey-stage" aria-label={locale === 'en' ? 'NyxLink player preview' : 'Vista previa del reproductor NyxLink'}>
        <div className="obey-discord-mock">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <img src="/wild-joker.png" alt="" width={24} height={24} style={{ borderRadius: 999, objectFit: 'cover' }} />
              <strong style={{ fontSize: 13.5 }}>OBEY YOUR MASTER</strong>
              <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#5865f2', color: '#fff' }}>APP</span>
            </div>
            <span className="ph-mono" style={{ fontSize: 11.5, color: 'var(--success)' }}>NyxLink · 48kHz</span>
          </div>
          <div className="obey-discord-embed">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 700 }}>
                  {locale === 'en' ? 'NOW PLAYING' : 'REPRODUCIENDO AHORA'}
                </div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Midnight Drive · Phantom Session</div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {locale === 'en' ? `Live queue · Active filter: ${audioFilter}` : `Cola en directo · Filtro activo: ${audioFilter}`}
                </div>
              </div>
              <StatusBadge tone="live" dot>24/7</StatusBadge>
            </div>
            <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginTop: 4 }}>
              <div style={{ width: '64%', height: '100%', background: 'linear-gradient(90deg, var(--signal), var(--accent), var(--gold))' }} />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Volume2 size={14} aria-hidden="true" style={{ color: 'var(--accent)' }} />
            {locale === 'en' ? 'Preview audio filters:' : 'Prueba filtros al instante:'}
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['Natural', 'BassBoost', 'Nightcore', '8D'] as const).map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setAudioFilter(preset)}
                className="studio-chip-btn"
                style={audioFilter === preset ? { background: 'rgba(37,99,235,0.2)', borderColor: 'var(--border-cobalt)', color: '#fff' } : undefined}
              >
                {preset}
              </button>
            ))}
          </div>
        </div>
      </div>
    )
  }

  if (moduleId === 'cards') {
    const active = CANVAS_SHOWCASE.find(c => c.id === canvasSlide) || CANVAS_SHOWCASE[0]
    return (
      <div className="obey-stage" aria-label="Canvas V6 Preview">
        <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
          {CANVAS_SHOWCASE.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCanvasSlide(item.id)}
              className="studio-chip-btn"
              style={canvasSlide === item.id ? { background: 'rgba(250,204,21,0.14)', borderColor: 'var(--border-gold)', color: '#fff' } : undefined}
            >
              {locale === 'en' ? item.labelEn : item.labelEs}
            </button>
          ))}
        </div>
        <div style={{ position: 'relative', borderRadius: 10, overflow: 'hidden', border: '1px solid var(--border-cobalt)', background: '#070a14' }}>
          <img src={active.src} alt={locale === 'en' ? active.labelEn : active.labelEs} style={{ width: '100%', height: 190, objectFit: 'cover', display: 'block' }} />
        </div>
        <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>{locale === 'en' ? active.captionEn : active.captionEs}</div>
      </div>
    )
  }

  if (moduleId === 'panel' || moduleId === 'moderation') {
    const items: Array<{ key: keyof typeof demoSwitches; label: string; desc: string }> = [
      { key: 'antispam', label: 'Anti-Spam', desc: locale === 'en' ? 'Blocks rapid message bursts' : 'Bloquea ráfagas de mensajes repetidos' },
      { key: 'antiinvites', label: 'Anti-Invites', desc: locale === 'en' ? 'Removes external discord.gg URLs' : 'Elimina enlaces de invitación externos' },
      { key: 'welcome', label: 'Canvas V6', desc: locale === 'en' ? 'Custom welcome artwork on join' : 'Renderiza bienvenida gráfica al entrar' },
      { key: 'logs', label: locale === 'en' ? 'Audit Logs' : 'Logs por canal', desc: locale === 'en' ? 'Separates voice, message & mod events' : 'Separa eventos de voz, mensajes y moderación' },
    ]
    return (
      <div className="obey-stage">
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 8 }}>
          {items.map(item => {
            const on = demoSwitches[item.key]
            return (
              <button
                key={item.key}
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => setDemoSwitches(s => ({ ...s, [item.key]: !s[item.key] }))}
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  gap: 10,
                  padding: '10px 12px',
                  borderRadius: 10,
                  border: `1px solid ${on ? 'var(--border-cobalt)' : 'var(--border)'}`,
                  background: on ? 'rgba(37,99,235,0.12)' : 'var(--bg)',
                  color: 'var(--text)',
                  textAlign: 'left',
                }}
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 600 }}>{item.label}</div>
                  <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{item.desc}</div>
                </div>
                <span className="ph-mono" style={{ fontSize: 11, fontWeight: 700, color: on ? 'var(--accent)' : 'var(--muted)' }}>
                  {on ? 'ON' : 'OFF'}
                </span>
              </button>
            )
          })}
        </div>
      </div>
    )
  }

  return (
    <div className="obey-stage">
      <div style={{ display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 600 }}>
        <FolderTree size={15} aria-hidden="true" style={{ color: 'var(--gold)' }} />
        {locale === 'en' ? 'Sample server hierarchy snapshot' : 'Estructura de plantilla capturada'}
      </div>
      <div style={{ display: 'grid', gap: 6, fontSize: 12.5, color: 'var(--muted)' }} className="ph-mono">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--text)' }}>
          <Hash size={13} aria-hidden="true" style={{ color: 'var(--accent)' }} /> bienvenida · normas · anuncios
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Hash size={13} aria-hidden="true" style={{ color: 'var(--gold)' }} /> musica · peticiones · vip-lounge
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={13} aria-hidden="true" style={{ color: 'var(--success)' }} /> mod-logs · tickets · automod
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const { locale, formatNumber } = useI18n()
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [features, setFeatures] = useState<FeaturesData | null>(null)
  const [nowPlaying, setNowPlaying] = useState<NowPlayingTrack[]>([])
  const [commands, setCommands] = useState<CommandItem[]>([])
  const [activeModule, setActiveModule] = useState<string>('audio')
  const [activeCmdCat, setActiveCmdCat] = useState<string>('all')
  const [demoTrackIdx, setDemoTrackIdx] = useState(0)
  const [demoPlaying, setDemoPlaying] = useState(true)
  const [faqOpen, setFaqOpen] = useState<number | null>(0)

  useEffect(() => {
    let active = true
    Promise.all([
      fetch('/api/public/health').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/stats').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/public/features').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/nowplaying').then(r => (r.ok ? r.json() : null)).catch(() => null),
      fetch('/api/public/commands').then(r => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([h, s, f, n, c]) => {
      if (!active) return
      if (h) setHealth(h)
      if (s) setStats(s)
      if (f) setFeatures(f)
      if (Array.isArray(n?.tracks)) setNowPlaying(n.tracks)
      if (Array.isArray(c?.commands)) setCommands(c.commands)
    })
    return () => {
      active = false
    }
  }, [])

  const selectedModule = SYSTEM_MODULES.find(m => m.id === activeModule) || SYSTEM_MODULES[0]
  const SelectedIcon = selectedModule.icon
  const audioNodes = health?.audioNodes || []
  const onlineNodesCount = audioNodes.filter(n => n.status === 'online').length
  const totalNodesCount = audioNodes.length

  const commandCategories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of commands) {
      const cat = c.category || 'General'
      counts.set(cat, (counts.get(cat) || 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [commands])

  const previewCommands = useMemo(() => {
    const base = activeCmdCat === 'all' ? commands : commands.filter(c => (c.category || 'General') === activeCmdCat)
    return base.slice(0, 8)
  }, [commands, activeCmdCat])

  const liveTrack = nowPlaying[0]
  const demoTrack = DEMO_TRACKS[demoTrackIdx % DEMO_TRACKS.length]

  const faqs = locale === 'en'
    ? [
        { q: 'Does OBEY support Spotify, Apple Music and YouTube Music?', a: 'Yes. OBEY Music searches and queues tracks, playlists and albums across Spotify, Apple Music and YouTube Music with realtime Discord-to-Web sync.' },
        { q: 'Are custom Canvas V6 cards included without a paywall?', a: 'Yes. Welcome, farewell, rank cards and leaderboards are rendered directly on our backend using the official V6 Wild Joker templates or your own uploaded backgrounds.' },
        { q: 'Can I configure AutoMod and Logs from the browser?', a: 'Yes. Sign in with Discord to open the Control Center, toggle 7 AutoMod shields, edit Welcome messages with live previews, and manage Audit Logs.' },
      ]
    : [
        { q: '¿Qué fuentes soporta OBEY Music?', a: 'Soporta Spotify, Apple Music y YouTube Music mediante nuestro clúster NyxLink multi-nodo, con búsqueda directa, playlists personales y letra sincronizada.' },
        { q: '¿Las tarjetas visuales V6 de Wild Joker tienen coste extra?', a: 'No. Las tarjetas de bienvenida, rango y clasificación se renderizan en HD directamente desde el servidor usando nuestras plantillas oficiales V6 o tus fondos.' },
        { q: '¿Puedo configurar AutoMod, logs y bienvenida desde el navegador?', a: 'Sí. Inicia sesión con Discord para entrar al Control Center y aplicar cambios en tiempo real sincronizados con MongoDB.' },
      ]

  return (
    <PublicShell active="home">
      <main>
        {/* Asymmetric Hero Section */}
        <section className="obey-hero obey-aura-bg">
          <div className="obey-container obey-hero-grid" style={{ position: 'relative', zIndex: 1 }}>
            <motion.div
              style={{ display: 'grid', gap: 20 }}
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.36, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <StatusBadge tone={health?.ready ? 'live' : 'gold'} dot>
                  {health?.ready
                    ? locale === 'en'
                      ? `Online · NyxLink & ${health.commandsCount ?? 0} commands`
                      : `En línea · Clúster NyxLink y ${health.commandsCount ?? 0} comandos`
                    : locale === 'en'
                      ? 'Syncing Discord Gateway…'
                      : 'Conectando con Discord…'}
                </StatusBadge>
                <StatusBadge tone="gold">Phantom Studio V6</StatusBadge>
              </div>

              <h1 style={{ fontSize: 'clamp(34px, 4.9vw, 56px)', lineHeight: 1.05, letterSpacing: '-0.036em' }}>
                {locale === 'en' ? (
                  <>
                    Studio-grade music, AutoMod & Canvas V6 with{' '}
                    <span className="obey-gradient-text">Wild Joker identity.</span>
                  </>
                ) : (
                  <>
                    Música Hi-Fi, AutoMod y Canvas V6 con{' '}
                    <span className="obey-gradient-text">identidad propia.</span>
                  </>
                )}
              </h1>

              <p style={{ fontSize: 16.5, color: 'var(--text-secondary)', maxWidth: 620, lineHeight: 1.6 }}>
                {locale === 'en'
                  ? 'OBEY YOUR MASTER unites a multi-node NyxLink audio engine, V6 custom visuals and a fast Discord Control Center — built without cluttered admin templates.'
                  : 'OBEY YOUR MASTER une reproducción distribuida NyxLink, personalización gráfica V6 y un Control Center rápido y limpio conectado directamente a tu servidor.'}
              </p>

              {/* Supported Music Sources & V6 Hex Badges */}
              <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 14 }}>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 10, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                  <img src="/obey-icons/brand_spotify.svg" alt="Spotify" width={18} height={18} />
                  <img src="/obey-icons/brand_applemusic.svg" alt="Apple Music" width={18} height={18} />
                  <img src="/obey-icons/brand_youtubemusic.svg" alt="YouTube Music" width={18} height={18} />
                  <span style={{ fontSize: 12, color: 'var(--muted)', paddingLeft: 4 }}>Spotify · Apple · YT Music</span>
                </div>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
                  {V6_BADGES.map(b => (
                    <img
                      key={b.src}
                      src={b.src}
                      alt={b.label}
                      width={28}
                      height={28}
                      style={{ borderRadius: 7, border: '1px solid var(--border-gold)' }}
                    />
                  ))}
                </div>
              </div>

              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a href={INVITE_URL} target="_blank" rel="noreferrer" className="ph-btn ph-btn-discord ph-btn-lg">
                  {locale === 'en' ? 'Add to Discord' : 'Invitar a Discord'}
                  <ExternalLink size={15} aria-hidden="true" />
                </a>
                <a href="/panel/" className="ph-btn ph-btn-primary ph-btn-lg">
                  <LayoutDashboard size={15} aria-hidden="true" />
                  {locale === 'en' ? 'Open Control Center' : 'Abrir Control Center'}
                </a>
                <Link href="/commands/" className="ph-btn ph-btn-secondary ph-btn-lg">
                  <Terminal size={15} aria-hidden="true" />
                  {locale === 'en' ? 'Commands' : 'Ver comandos'}
                </Link>
                {features?.topgg?.showOnWeb && features.topgg.voteUrl ? (
                  <a href={features.topgg.voteUrl} target="_blank" rel="noreferrer" className="ph-btn ph-btn-ghost ph-btn-lg">
                    <Vote size={15} aria-hidden="true" />
                    Top.gg
                  </a>
                ) : null}
              </div>

              <div className="obey-stat-strip">
                <div className="obey-stat-box">
                  <div className="obey-stat-value ph-mono">{stats?.guilds ?? health?.guilds ?? '—'}</div>
                  <div className="obey-stat-label">{locale === 'en' ? 'Active servers' : 'Servidores activos'}</div>
                </div>
                <div className="obey-stat-box">
                  <div className="obey-stat-value ph-mono">
                    {typeof stats?.users === 'number' ? formatNumber(stats.users) : '—'}
                  </div>
                  <div className="obey-stat-label">{locale === 'en' ? 'Connected users' : 'Usuarios conectados'}</div>
                </div>
                <div className="obey-stat-box">
                  <div className="obey-stat-value ph-mono">{commands.length || health?.commandsCount || '—'}</div>
                  <div className="obey-stat-label">{locale === 'en' ? 'Slash commands' : 'Comandos slash'}</div>
                </div>
              </div>
            </motion.div>

            {/* Right Showcase Console backed by Wild Joker Profile V6 */}
            <motion.aside
              className="obey-console"
              aria-label={locale === 'en' ? 'Live NyxLink Audio Console' : 'Consola de audio y nodos NyxLink'}
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.06, ease: 'easeOut' }}
            >
              <div style={{ borderRadius: 12, overflow: 'hidden', border: '1px solid var(--border-gold)', position: 'relative' }}>
                <img
                  src="/brand/obey_profile_base.webp"
                  alt="Wild Joker Canvas V6 Showcase"
                  width={480}
                  height={160}
                  style={{ width: '100%', height: 138, objectFit: 'cover', display: 'block' }}
                />
                <div style={{ position: 'absolute', inset: 'auto 0 0 0', padding: '10px 14px', background: 'linear-gradient(180deg, transparent 0%, rgba(7,10,20,0.92) 70%)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
                  <span className="ph-mono" style={{ fontSize: 11.5, color: 'var(--gold)', fontWeight: 700 }}>
                    WILD JOKER · CANVAS V6
                  </span>
                  <Link href="/status/" className="ph-badge ph-badge-live" style={{ fontSize: 11 }}>
                    <span className="ph-dot" aria-hidden="true" />
                    {totalNodesCount > 0 ? `${onlineNodesCount}/${totalNodesCount} NyxLink` : 'Live'}
                  </Link>
                </div>
              </div>

              <div className="obey-card-raised" style={{ padding: 14, display: 'grid', gap: 12 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  <div
                    style={{
                      width: 52,
                      height: 52,
                      borderRadius: 11,
                      flex: 'none',
                      overflow: 'hidden',
                      display: 'grid',
                      placeItems: 'center',
                      background: 'linear-gradient(145deg, rgba(37,99,235,0.34), rgba(250,204,21,0.22))',
                      border: '1px solid var(--border-cobalt)',
                    }}
                  >
                    {liveTrack?.thumbnail ? (
                      <img src={liveTrack.thumbnail} alt="" width={52} height={52} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Disc3 size={22} aria-hidden="true" style={{ color: '#fff' }} />
                    )}
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 14.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {liveTrack?.title || demoTrack.title}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: 12.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {liveTrack ? `${liveTrack.author || 'Artista'} · ${liveTrack.guildName || 'Discord'}` : demoTrack.author}
                    </div>
                  </div>

                  {!liveTrack ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      aria-label={demoPlaying ? 'Pausar demo' : 'Reanudar demo'}
                      onClick={() => setDemoPlaying(v => !v)}
                    >
                      {demoPlaying ? <Pause size={14} aria-hidden="true" /> : <Play size={14} aria-hidden="true" />}
                    </Button>
                  ) : null}
                </div>

                <div className={`obey-eq ${demoPlaying || liveTrack ? 'obey-eq-live' : ''}`} aria-hidden="true">
                  {[38, 72, 54, 90, 62, 84, 46, 95, 68, 52, 86, 60, 78, 44].map((h, i) => (
                    <span key={i} style={{ height: `${h}%` }} />
                  ))}
                </div>

                {!liveTrack ? (
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {DEMO_TRACKS.map((tItem, idx) => (
                      <button
                        key={tItem.tag}
                        type="button"
                        onClick={() => setDemoTrackIdx(idx)}
                        className="studio-chip-btn"
                        style={demoTrackIdx === idx ? { borderColor: 'var(--border-cobalt)', background: 'rgba(37,99,235,0.16)', color: '#fff' } : undefined}
                      >
                        {tItem.tag}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            </motion.aside>
          </div>
        </section>

        {/* Value Pillars */}
        <section className="obey-section">
          <div className="obey-container">
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 16 }}>
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <StatusBadge tone="cobalt" icon={<Zap size={12} aria-hidden="true" />}>
                  {locale === 'en' ? 'Zero clutter' : 'Cero plantillas genéricas'}
                </StatusBadge>
                <h2 style={{ fontSize: 17, margin: '4px 0 0' }}>
                  {locale === 'en' ? 'Unified Music + Control Center' : 'Estudio musical y panel unificados'}
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>
                  {locale === 'en'
                    ? 'Switch tracks, adjust AutoMod shields and preview welcome cards in seconds from desktop or mobile.'
                    : 'Controla colas NyxLink, activa escudos AutoMod y edita bienvenidas sin perder tiempo entre comandos.'}
                </p>
              </div>
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <StatusBadge tone="gold" icon={<Sparkles size={12} aria-hidden="true" />}>Canvas V6</StatusBadge>
                <h2 style={{ fontSize: 17, margin: '4px 0 0' }}>
                  {locale === 'en' ? 'Authentic Wild Joker visuals' : 'Personalización visual V6'}
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>
                  {locale === 'en'
                    ? 'HD rank, welcome and leaderboard cards rendered on the server with custom backgrounds.'
                    : 'Tarjetas de rango, subida de nivel, bienvenidas y rankings renderizados en el servidor con fondos propios.'}
                </p>
              </div>
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <StatusBadge tone="live" dot>NyxLink Cluster</StatusBadge>
                <h2 style={{ fontSize: 17, margin: '4px 0 0' }}>
                  {locale === 'en' ? 'Seamless multi-node audio' : 'Cero cortes en tu canal de voz'}
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>
                  {locale === 'en'
                    ? 'Automatic failover across distributed nodes, smart autoplay and persistent 24/7 mode.'
                    : 'Balanceo entre múltiples nodos NyxLink con failover transparente, autoplay inteligente y modo 24/7.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Interactive Module Workbench */}
        <section className="obey-section">
          <div className="obey-container">
            <div style={{ marginBottom: 26, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <StatusBadge tone="cobalt" icon={<Sparkles size={12} aria-hidden="true" />}>
                  {locale === 'en' ? 'Interactive workbench' : 'Demostración interactiva'}
                </StatusBadge>
                <h2 style={{ marginTop: 12, fontSize: 'clamp(24px, 3vw, 34px)', letterSpacing: '-0.03em' }}>
                  {locale === 'en' ? 'Inspect what OBEY powers inside Discord' : 'Explora lo que OBEY construye dentro de tu Discord'}
                </h2>
              </div>
              <a href="/panel/" className="ph-btn ph-btn-secondary ph-btn-md">
                {locale === 'en' ? 'Open in Panel' : 'Configurar en el panel'}
              </a>
            </div>

            <div className="obey-workbench">
              <div className="obey-tab-rail" role="tablist" aria-label={locale === 'en' ? 'OBEY Modules' : 'Módulos de OBEY'}>
                {SYSTEM_MODULES.map(mod => {
                  const Icon = mod.icon
                  const isSel = activeModule === mod.id
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="tab"
                      aria-selected={isSel}
                      className="obey-tab-btn"
                      onClick={() => setActiveModule(mod.id)}
                    >
                      <Icon size={17} aria-hidden="true" style={{ color: isSel ? 'var(--accent)' : 'var(--muted)', flex: 'none' }} />
                      <span style={{ display: 'grid', gap: 2 }}>
                        <strong style={{ fontSize: 14 }}>{locale === 'en' ? mod.titleEn : mod.titleEs}</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{locale === 'en' ? mod.tagEn : mod.tagEs}</span>
                      </span>
                    </button>
                  )
                })}
              </div>

              <AnimatePresence mode="wait">
                <motion.div
                  key={selectedModule.id}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.16 }}
                  className="obey-card"
                  role="tabpanel"
                  style={{ padding: 24, display: 'grid', gap: 18 }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div
                      style={{
                        width: 44,
                        height: 44,
                        borderRadius: 12,
                        display: 'grid',
                        placeItems: 'center',
                        background: 'rgba(37,99,235,0.14)',
                        border: '1px solid var(--border-cobalt)',
                        color: 'var(--accent)',
                      }}
                    >
                      <SelectedIcon size={20} aria-hidden="true" />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--gold)', fontWeight: 600 }}>
                        {locale === 'en' ? selectedModule.tagEn : selectedModule.tagEs}
                      </div>
                      <h3 style={{ fontSize: 21, letterSpacing: '-0.02em', margin: 0 }}>
                        {locale === 'en' ? selectedModule.titleEn : selectedModule.titleEs}
                      </h3>
                    </div>
                  </div>

                  <p style={{ color: 'var(--text-secondary)', fontSize: 14.5, lineHeight: 1.6, margin: 0 }}>
                    {locale === 'en' ? selectedModule.summaryEn : selectedModule.summaryEs}
                  </p>

                  <InteractiveModuleStage moduleId={selectedModule.id} locale={locale} />

                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                    {(locale === 'en' ? selectedModule.highlightsEn : selectedModule.highlightsEs).map(line => (
                      <li key={line} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 13.8 }}>
                        <Check size={15} aria-hidden="true" style={{ color: 'var(--accent)', marginTop: 3, flex: 'none' }} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>

                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {selectedModule.commands.map(cmd => (
                      <code key={cmd} className="ph-mono" style={{ fontSize: 12, padding: '3px 9px', borderRadius: 7, background: 'var(--bg)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}>
                        {cmd}
                      </code>
                    ))}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        {/* Live Commands Preview (accessible semantic buttons, zero nested interactive divs) */}
        <section className="obey-section">
          <div className="obey-container" style={{ display: 'grid', gap: 20 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 14 }}>
              <div>
                <h2 style={{ fontSize: 'clamp(22px, 2.8vw, 30px)', letterSpacing: '-0.025em', margin: 0 }}>
                  {locale === 'en' ? 'Slash Command Reference' : 'Comandos disponibles al instante'}
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 14, marginTop: 6 }}>
                  {locale === 'en' ? 'Click any card to copy its syntax.' : 'Pulsa cualquier tarjeta para copiar su sintaxis.'}
                </p>
              </div>
              <Link href="/commands/" className="ph-btn ph-btn-secondary ph-btn-sm">
                <Terminal size={14} aria-hidden="true" />
                {locale === 'en' ? `All ${commands.length} commands` : `Ver los ${commands.length} comandos`}
              </Link>
            </div>

            {commandCategories.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                <button
                  type="button"
                  onClick={() => setActiveCmdCat('all')}
                  className="studio-chip-btn"
                  style={activeCmdCat === 'all' ? { background: 'rgba(37,99,235,0.2)', borderColor: 'var(--border-cobalt)', color: '#fff' } : undefined}
                >
                  {locale === 'en' ? 'All' : 'Todos'}
                </button>
                {commandCategories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCmdCat(cat)}
                    className="studio-chip-btn"
                    style={activeCmdCat === cat ? { background: 'rgba(37,99,235,0.2)', borderColor: 'var(--border-cobalt)', color: '#fff' } : undefined}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            ) : null}

            <div className="obey-commands-grid">
              {previewCommands.map(cmd => (
                <button
                  key={cmd.name}
                  type="button"
                  onClick={() => {
                    navigator.clipboard
                      ?.writeText(`/${cmd.name}`)
                      .then(() => toast.success(`${locale === 'en' ? 'Copied' : 'Copiado'} /${cmd.name}`))
                      .catch(() => {})
                  }}
                  className="obey-card"
                  style={{ padding: 18, display: 'grid', gap: 10, cursor: 'pointer', textAlign: 'left', color: 'inherit' }}
                  title={locale === 'en' ? 'Click to copy command' : 'Haz clic para copiar el comando'}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <code className="ph-mono" style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>
                      /{cmd.name}
                    </code>
                    <span style={{ fontSize: 11.5, padding: '2px 9px', borderRadius: 999, background: 'var(--raised)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
                      {cmd.category}
                    </span>
                  </div>
                  <p style={{ color: 'var(--muted)', fontSize: 13.5, margin: 0 }}>{cmd.description || 'Slash command'}</p>
                </button>
              ))}
            </div>
          </div>
        </section>

        {/* FAQ & Final CTA */}
        <section className="obey-section">
          <div className="obey-container" style={{ display: 'grid', gap: 28 }}>
            <div style={{ display: 'grid', gap: 10 }}>
              <h2 style={{ fontSize: 'clamp(20px, 2.5vw, 26px)', letterSpacing: '-0.025em', margin: '0 0 8px' }}>
                {locale === 'en' ? 'Frequently asked questions' : 'Preguntas frecuentes'}
              </h2>
              {faqs.map((item, idx) => {
                const open = faqOpen === idx
                return (
                  <div key={item.q} className="obey-card" style={{ padding: '14px 18px' }}>
                    <button
                      type="button"
                      aria-expanded={open}
                      onClick={() => setFaqOpen(open ? null : idx)}
                      style={{
                        width: '100%',
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'center',
                        gap: 12,
                        background: 'transparent',
                        border: 0,
                        padding: 0,
                        color: 'var(--text)',
                        fontWeight: 600,
                        fontSize: 14.5,
                        textAlign: 'left',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{item.q}</span>
                      <ChevronDown size={16} aria-hidden="true" style={{ transform: open ? 'rotate(180deg)' : 'none', transition: 'transform 140ms ease', color: 'var(--muted)', flexShrink: 0 }} />
                    </button>
                    {open ? <p style={{ margin: '10px 0 0', fontSize: 13.5, color: 'var(--muted)', lineHeight: 1.6 }}>{item.a}</p> : null}
                  </div>
                )
              })}
            </div>

            <div className="obey-card" style={{ padding: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 20, borderColor: 'var(--border-cobalt)' }}>
              <div style={{ display: 'grid', gap: 8, maxWidth: 620 }}>
                <StatusBadge tone="live" dot icon={<Cpu size={12} aria-hidden="true" />}>
                  {locale === 'en' ? 'Live Infrastructure · NyxLink & MongoDB' : 'Infraestructura en vivo · NyxLink y MongoDB'}
                </StatusBadge>
                <h2 style={{ fontSize: 'clamp(20px, 2.6vw, 28px)', letterSpacing: '-0.025em', margin: 0 }}>
                  {locale === 'en' ? 'Bring OBEY YOUR MASTER to your server today.' : 'Lleva OBEY YOUR MASTER a tu servidor en menos de un minuto.'}
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 14.5, margin: 0 }}>
                  {locale === 'en'
                    ? 'Inspect live cluster telemetry, browse slash commands or authenticate directly into the Web Control Center.'
                    : 'Consulta la telemetría del clúster en directo, revisa cada comando slash o entra al panel web con Discord.'}
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a href={INVITE_URL} target="_blank" rel="noreferrer" className="ph-btn ph-btn-discord ph-btn-md">
                  {locale === 'en' ? 'Invite Bot' : 'Invitar bot'} <ExternalLink size={14} aria-hidden="true" />
                </a>
                <a href="/panel/" className="ph-btn ph-btn-primary ph-btn-md">
                  {locale === 'en' ? 'Open Panel' : 'Ir al panel'}
                </a>
                <Link href="/status/" className="ph-btn ph-btn-secondary ph-btn-md">
                  <Activity size={14} aria-hidden="true" />
                  {locale === 'en' ? 'Status' : 'Estado'}
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  )
}
