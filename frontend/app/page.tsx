'use client'

import { useEffect, useMemo, useState } from 'react'
import Link from 'next/link'
import { AnimatePresence, motion } from 'framer-motion'
import { toast } from 'sonner'
import {
  Activity,
  AudioLines,
  Check,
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
import { PublicShell, type PublicHealthSnapshot } from '../components/public-shell'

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

const INVITE_URL =
  'https://discord.com/oauth2/authorize?client_id=1460818547193417931&scope=bot+applications.commands&permissions=8'

const CANVAS_SHOWCASE = [
  { id: 'rank', label: 'Tarjeta de Rango', src: '/rankcard.png', caption: 'Renderizado dinámico de XP, nivel y ranking en HD.' },
  { id: 'welcome', label: 'Bienvenida Canvas', src: '/base.png', caption: 'Fondos personalizados y avatar con recorte automático.' },
  { id: 'levelup', label: 'Subida de Nivel', src: '/levelup.png', caption: 'Notificación visual instantánea al subir de nivel.' },
  { id: 'lb', label: 'Top Comunidad', src: '/first_leaderboard.png', caption: 'Tabla de clasificación visual de actividad y voz.' },
] as const

const SYSTEM_MODULES = [
  {
    id: 'audio',
    title: 'Audio NyxLink Hi-Fi',
    tag: 'Streaming multi-nodo',
    summary:
      'Motor de reproducción distribuido con failover automático entre nodos, modo 24/7 persistente, autoplay por similitud, letras sincronizadas y 14 filtros en tiempo real.',
    highlights: [
      'Conmutación transparente entre nodos NyxLink sin cortar la cola',
      'Cola sincronizada en tiempo real entre Discord y el reproductor web',
      'Playlists personales, favoritos y filtros desde el navegador',
    ],
    commands: ['/music play', '/247', '/autoplay', '/music filter'],
    icon: AudioLines,
  },
  {
    id: 'cards',
    title: 'Niveles & Tarjetas Canvas',
    tag: 'Visuales HD incluidos',
    summary:
      'A diferencia de otros bots que cobran por personalización visual, OBEY renderiza tarjetas Canvas de bienvenida, perfil, subida de nivel y rankings sin paywalls.',
    highlights: [
      'Fondos subidos por servidor en la vista Tarjetas Canvas',
      'Previsualización real desde el panel antes de publicar en Discord',
      'Rankings separados por texto y minutos en canal de voz',
    ],
    commands: ['/rank profile', '/rank leaderboard', '/welcome setup'],
    icon: Trophy,
  },
  {
    id: 'panel',
    title: 'Panel de Control Unificado',
    tag: 'Gestión en directo',
    summary:
      'Activa módulos AutoMod, cambia el prefijo, configura logs o controla la música en directo desde un único panel autenticado con Discord.',
    highlights: [
      'Control directo de protecciones AutoMod y ajustes de servidor',
      'Edición en vivo de bienvenida con vista previa exacta de Discord',
      'Cambios guardados en MongoDB reflejados al instante en el bot',
    ],
    commands: ['/panel', '/config view', '/logs setup'],
    icon: LayoutDashboard,
  },
  {
    id: 'moderation',
    title: 'Moderación & Anti-Raid',
    tag: '7 escudos en tiempo real',
    summary:
      'Protege tu comunidad contra spam, enlaces no autorizados, menciones masivas, mayúsculas, selfbots e invitaciones externas con registros por categoría.',
    highlights: [
      'AutoMod configurable por canal y límite sin tocar JSON ni prefijos complejos',
      'Historial de sanciones por usuario, advertencias y mute persistente',
      'Logs separados para mensajes, miembros, voz, servidor y moderación',
    ],
    commands: ['/moderation warn', '/moderation mute', '/moderation ban', '/logs'],
    icon: ShieldCheck,
  },
  {
    id: 'economy',
    title: 'Economía, Tienda & Sorteos',
    tag: 'Retención activa',
    summary:
      'Sistema económico completo con cartera, banco, recompensas diarias, tienda de roles por servidor y sorteos automatizados con re-sorteo al instante.',
    highlights: [
      'Balances separados en efectivo y banco con historial limpio',
      'Tienda configurable para desbloquear roles con actividad real',
      'Sorteos con requisitos de rol, duración flexible y validación',
    ],
    commands: ['/economy balance', '/economy daily', '/giveaway start'],
    icon: Coins,
  },
  {
    id: 'builder',
    title: 'Server Builder & Plantillas',
    tag: 'Arquitectura asistida',
    summary:
      'Inspecciona la jerarquía exacta de categorías, canales y roles de tu servidor para guardar snapshots reutilizables y verificar permisos antes de aplicar cambios.',
    highlights: [
      'Lectura en vivo de categorías, canales de texto/voz y roles',
      'Captura de plantillas y puntos de restauración por servidor',
      'Sincronizado entre Discord y el módulo Server Builder del panel',
    ],
    commands: ['/architect', '/admin setup'],
    icon: Hammer,
  },
] as const

const DEMO_TRACKS = [
  { title: 'NyxLink High-Bitrate Stream', author: 'Cola 24/7 · Modo Autoplay', duration: '03:42', tag: 'AUTOPLAY' },
  { title: 'Audio Filter Studio · Bass + EQ', author: 'Procesamiento en nodo activo', duration: '04:15', tag: '14 FILTROS' },
  { title: 'Sync Queue · Discord ↔ Web', author: 'Control directo desde /panel/', duration: '02:58', tag: 'EN VIVO' },
]

function InteractiveModuleStage({ moduleId }: { moduleId: string }) {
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
      <div className="obey-stage" aria-label="Vista previa del reproductor NyxLink">
        <div className="obey-discord-mock">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <img src="/wild-joker.png" alt="" width={24} height={24} style={{ borderRadius: 999, objectFit: 'cover' }} />
              <strong style={{ fontSize: 13.5 }}>OBEY YOUR MASTER</strong>
              <span style={{ fontSize: 10, fontWeight: 700, padding: '1px 6px', borderRadius: 4, background: '#5865f2', color: '#fff' }}>APP</span>
            </div>
            <span className="obey-mono" style={{ fontSize: 11.5, color: 'var(--success)' }}>NyxLink · 48kHz</span>
          </div>
          <div className="obey-discord-embed">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
              <div>
                <div style={{ fontSize: 11.5, color: 'var(--accent)', fontWeight: 700 }}>REPRODUCIENDO AHORA</div>
                <div style={{ fontWeight: 700, fontSize: 15 }}>Midnight Drive · Synthwave Session</div>
                <div style={{ fontSize: 12.5, color: 'var(--muted)' }}>Cola en directo · Filtro activo: {audioFilter}</div>
              </div>
              <span className="obey-pill obey-pill-ok" style={{ fontSize: 11 }}>24/7 Activo</span>
            </div>
            <div style={{ height: 5, borderRadius: 999, background: 'rgba(255,255,255,0.1)', overflow: 'hidden', marginTop: 4 }}>
              <div style={{ width: '64%', height: '100%', background: 'linear-gradient(90deg, var(--signal), var(--accent))' }} />
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            <Volume2 size={14} style={{ color: 'var(--signal)' }} /> Prueba filtros al instante:
          </span>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {(['Natural', 'BassBoost', 'Nightcore', '8D'] as const).map(preset => (
              <button
                key={preset}
                type="button"
                onClick={() => setAudioFilter(preset)}
                className="studio-chip-btn"
                style={audioFilter === preset ? { background: 'rgba(255,59,78,0.18)', borderColor: 'rgba(255,92,108,0.55)', color: '#fff' } : undefined}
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
      <div className="obey-stage" aria-label="Galería de tarjetas Canvas OBEY">
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
          {CANVAS_SHOWCASE.map(item => (
            <button
              key={item.id}
              type="button"
              onClick={() => setCanvasSlide(item.id)}
              className={`studio-chip-btn ${canvasSlide === item.id ? 'active' : ''}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div
          style={{
            position: 'relative',
            borderRadius: 10,
            overflow: 'hidden',
            border: '1px solid var(--border-strong)',
            background: 'linear-gradient(135deg, #13151d 0%, #090a0f 100%)',
            padding: 18,
            display: 'grid',
            gap: 14,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 14, flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
              <img
                src="/wild-joker.png"
                alt="Wild Joker"
                width={58}
                height={58}
                style={{ width: 58, height: 58, borderRadius: 14, objectFit: 'cover', border: '2px solid var(--signal)' }}
              />
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <strong style={{ fontSize: 16 }}>Wild Joker</strong>
                  <span className="obey-mono" style={{ fontSize: 11.5, color: 'var(--gold)' }}>LVL 24</span>
                </div>
                <span style={{ fontSize: 12.5, color: 'var(--muted)' }}>
                  {active.id === 'lb'
                    ? '#1 en actividad semanal · 14.820 XP'
                    : active.id === 'levelup'
                      ? 'Subió de Nivel 23 a Nivel 24'
                      : active.id === 'welcome'
                        ? 'Bienvenido a OBEY Community · Miembro #428'
                        : 'Rango #1 · 14.820 / 20.000 XP'}
                </span>
              </div>
            </div>
            <img
              src={active.src}
              alt={active.label}
              style={{ width: 148, height: 74, borderRadius: 8, objectFit: 'cover', border: '1px solid var(--border)' }}
            />
          </div>
          <div style={{ height: 7, borderRadius: 999, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
            <div style={{ width: '74%', height: '100%', background: 'linear-gradient(90deg, var(--signal), var(--gold))' }} />
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: 12.5, color: 'var(--muted)' }}>
          <span>{active.caption}</span>
          <span className="obey-pill obey-pill-signal" style={{ fontSize: 11 }}>Canvas V6</span>
        </div>
      </div>
    )
  }

  if (moduleId === 'panel') {
    const rows = [
      ['antispam', 'Escudo Anti-Spam', 'Limita ráfagas de mensajes automáticamente'] as const,
      ['antiinvites', 'Bloqueo de Invitaciones', 'Detecta links externos de Discord'] as const,
      ['welcome', 'Bienvenida Visual', 'Canal #bienvenidas con tarjeta Canvas'] as const,
      ['logs', 'Logs de Auditoría', 'Mensajes, sanciones, roles y voz'] as const,
    ]
    return (
      <div className="obey-stage" aria-label="Vista previa del panel web OBEY">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--muted)' }}>
          <span>Control rápido de módulos</span>
          <span className="obey-pill obey-pill-ok" style={{ fontSize: 11 }}>Sincronizado</span>
        </div>
        <div style={{ display: 'grid', gap: 8 }}>
          {rows.map(([key, title, hint]) => {
            const on = demoSwitches[key]
            return (
              <div
                key={key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: 12,
                  padding: '10px 12px',
                  borderRadius: 9,
                  background: 'var(--surface)',
                  border: `1px solid ${on ? 'rgba(225,29,72,0.34)' : 'var(--border)'}`,
                }}
              >
                <div style={{ minWidth: 0 }}>
                  <strong style={{ display: 'block', fontSize: 13.5 }}>{title}</strong>
                  <span style={{ display: 'block', fontSize: 12, color: 'var(--muted)' }}>{hint}</span>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={title}
                  className="studio-mini-switch"
                  data-on={on ? 'true' : 'false'}
                  onClick={() => setDemoSwitches(curr => ({ ...curr, [key]: !curr[key] }))}
                >
                  <span className="studio-mini-switch-thumb" />
                </button>
              </div>
            )
          })}
        </div>
      </div>
    )
  }

  if (moduleId === 'moderation') {
    return (
      <div className="obey-stage" aria-label="Vista previa de registros AutoMod">
        <div className="obey-discord-mock">
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>#mod-logs</span>
            <span className="obey-pill obey-pill-signal" style={{ fontSize: 11 }}>Caso #104</span>
          </div>
          <div className="obey-discord-embed" style={{ borderLeftColor: '#f59e0b' }}>
            <strong style={{ fontSize: 14 }}>AutoMod · Enlace de invitación bloqueado</strong>
            <p style={{ fontSize: 13, color: 'var(--muted)' }}>
              Usuario <code className="obey-mono">@miembro</code> acumuló 2 avisos en <code className="obey-mono">#general</code>. Acción automática aplicada y registrada sin latencia.
            </p>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', fontSize: 11.5, color: 'var(--muted)' }}>
              <span>• Anti-Spam: Activo</span>
              <span>• Anti-Invites: Activo</span>
              <span>• Anti-Mention: Límite 5</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (moduleId === 'economy') {
    return (
      <div className="obey-stage" aria-label="Vista previa de economía y sorteos">
        <div className="obey-discord-mock">
          <div className="obey-discord-embed" style={{ borderLeftColor: '#34d399' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
              <strong style={{ fontSize: 14 }}>Banco & Tienda de Comunidad</strong>
              <span className="obey-mono" style={{ fontSize: 12, color: 'var(--success)' }}>+$1,250 diarios</span>
            </div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 8, marginTop: 4 }}>
              <div style={{ padding: 9, borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>Cartera</div>
                <strong style={{ fontSize: 15 }}>8,420</strong>
              </div>
              <div style={{ padding: 9, borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>Banco</div>
                <strong style={{ fontSize: 15 }}>24,900</strong>
              </div>
              <div style={{ padding: 9, borderRadius: 8, background: 'var(--surface)', border: '1px solid var(--border)' }}>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>Sorteos</div>
                <strong style={{ fontSize: 15 }}>2 activos</strong>
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="obey-stage" aria-label="Vista previa de Server Builder">
      <div className="studio-tree">
        <div className="studio-tree-group">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
            <strong style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
              <FolderTree size={14} style={{ color: 'var(--warning)' }} /> CATEGORÍA · COMUNIDAD
            </strong>
            <span className="obey-mono" style={{ color: 'var(--muted)', fontSize: 11 }}>Snapshot verificado</span>
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
            {['bienvenida', 'anuncios', 'general', 'soporte'].map(ch => (
              <span key={ch} className="obey-mono" style={{ fontSize: 12, padding: '4px 9px', borderRadius: 7, background: 'var(--raised)', border: '1px solid var(--border)', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                <Hash size={12} style={{ color: 'var(--muted)' }} /> {ch}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}

export default function HomePage() {
  const [health, setHealth] = useState<PublicHealthSnapshot | null>(null)
  const [stats, setStats] = useState<StatsData | null>(null)
  const [features, setFeatures] = useState<FeaturesData | null>(null)
  const [nowPlaying, setNowPlaying] = useState<NowPlayingTrack[]>([])
  const [commands, setCommands] = useState<CommandItem[]>([])
  const [activeModule, setActiveModule] = useState<string>('audio')
  const [activeCmdCat, setActiveCmdCat] = useState<string>('Música')
  const [demoIndex, setDemoIndex] = useState(0)
  const [demoPlaying, setDemoPlaying] = useState(true)

  useEffect(() => {
    let mounted = true
    fetch('/api/public/health').then(r => (r.ok ? r.json() : null)).then(d => mounted && d && setHealth(d)).catch(() => {})
    fetch('/api/stats').then(r => (r.ok ? r.json() : null)).then(d => mounted && d && setStats(d)).catch(() => {})
    fetch('/api/public/features').then(r => (r.ok ? r.json() : null)).then(d => mounted && d && setFeatures(d)).catch(() => {})
    fetch('/api/nowplaying')
      .then(r => (r.ok ? r.json() : null))
      .then(d => mounted && Array.isArray(d?.tracks) && setNowPlaying(d.tracks))
      .catch(() => {})
    fetch('/api/public/commands')
      .then(r => (r.ok ? r.json() : null))
      .then(d => {
        if (!mounted || !Array.isArray(d?.commands)) return
        setCommands(d.commands)
      })
      .catch(() => {})
    return () => {
      mounted = false
    }
  }, [])

  useEffect(() => {
    if (!demoPlaying || nowPlaying.length > 0) return
    const timer = setInterval(() => {
      setDemoIndex(i => (i + 1) % DEMO_TRACKS.length)
    }, 5000)
    return () => clearInterval(timer)
  }, [demoPlaying, nowPlaying.length])

  const selectedModule = SYSTEM_MODULES.find(m => m.id === activeModule) || SYSTEM_MODULES[0]
  const SelectedIcon = selectedModule.icon

  const commandCategories = useMemo(() => {
    const counts = new Map<string, number>()
    for (const c of commands) {
      counts.set(c.category, (counts.get(c.category) || 0) + 1)
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
  }, [commands])

  useEffect(() => {
    if (commandCategories.length && !commandCategories.some(([cat]) => cat === activeCmdCat)) {
      setActiveCmdCat(commandCategories[0][0])
    }
  }, [commandCategories, activeCmdCat])

  const previewCommands = useMemo(
    () => commands.filter(c => c.category === activeCmdCat).slice(0, 6),
    [commands, activeCmdCat]
  )

  const liveTrack = nowPlaying[0]
  const demoTrack = DEMO_TRACKS[demoIndex]
  const onlineNodesCount = (health?.audioNodes || []).filter(n => n.status === 'online').length
  const totalNodesCount = (health?.audioNodes || []).length

  return (
    <PublicShell active="home">
      <main className="obey-aura-bg">
        <section className="obey-container" style={{ position: 'relative', zIndex: 1 }}>
          <div className="obey-hero-grid">
            <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.42, ease: 'easeOut' }}>
              <div className={`obey-pill obey-hero-status-pill ${health?.ready ? 'obey-pill-ok' : 'obey-pill-signal'}`}>
                <span className={health?.ready ? 'obey-dot-live' : 'obey-dot-warn'} />
                <span>{health?.ready ? 'Bot operativo 24/7' : 'Sistema OBEY'}</span>
                <span aria-hidden="true">·</span>
                <span>{stats?.guilds ?? health?.guilds ?? '—'} servidores</span>
                <span aria-hidden="true">·</span>
                <span>{stats?.activePlayers ?? 0} reproduciendo</span>
              </div>

              <h1 className="obey-hero-title">
                Todo lo que tu Discord necesita en una consola ultrarrápida.
              </h1>

              <p className="obey-hero-lead">
                Centraliza tu comunidad con OBEY YOUR MASTER: audio multi-nodo 24/7, tarjetas Canvas HD,
                AutoMod en tiempo real, economía, logs detallados y panel web autenticado con Discord.
              </p>

              <div className="obey-hero-actions">
                <a href={INVITE_URL} target="_blank" rel="noreferrer" className="obey-btn obey-btn-discord">
                  Añadir a Discord
                  <ExternalLink size={15} />
                </a>
                <a href="/panel/" className="obey-btn obey-btn-signal">
                  <LayoutDashboard size={15} />
                  Abrir panel web
                </a>
                <Link href="/commands/" className="obey-btn">
                  <Terminal size={15} />
                  Ver comandos
                </Link>
                {features?.topgg?.showOnWeb && features.topgg.voteUrl ? (
                  <a href={features.topgg.voteUrl} target="_blank" rel="noreferrer" className="obey-btn">
                    <Vote size={15} />
                    Votar
                  </a>
                ) : null}
              </div>

              <div className="obey-stat-strip">
                <div className="obey-stat-box">
                  <div className="obey-stat-value">{stats?.guilds ?? health?.guilds ?? '—'}</div>
                  <div className="obey-stat-label">Servidores activos</div>
                </div>
                <div className="obey-stat-box">
                  <div className="obey-stat-value">
                    {typeof stats?.users === 'number' ? stats.users.toLocaleString('es-ES') : '—'}
                  </div>
                  <div className="obey-stat-label">Usuarios conectados</div>
                </div>
                <div className="obey-stat-box">
                  <div className="obey-stat-value">{commands.length || health?.commandsCount || '—'}</div>
                  <div className="obey-stat-label">Comandos slash activos</div>
                </div>
              </div>
            </motion.div>

            <motion.aside
              className="obey-console"
              aria-label="Consola de audio y nodos NyxLink"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.08, ease: 'easeOut' }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 12 }}>
                <span className="obey-mono" style={{ fontSize: 12.5, color: 'var(--muted)', display: 'inline-flex', alignItems: 'center', gap: 8 }}>
                  <Radio size={14} style={{ color: 'var(--signal)' }} />
                  {liveTrack ? 'REPRODUCCIÓN EN VIVO' : 'CONSOLA NYXLINK · PREVIEW'}
                </span>
                <Link href="/status/" className="obey-pill obey-pill-ok" style={{ fontSize: 11.5 }}>
                  <span className="obey-dot-live" />
                  {totalNodesCount > 0 ? `${onlineNodesCount}/${totalNodesCount} nodos online` : 'Telemetría en vivo'}
                </Link>
              </div>

              <div className="obey-card-raised" style={{ padding: 16, display: 'grid', gap: 14 }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
                  <div
                    style={{
                      width: 56,
                      height: 56,
                      borderRadius: 12,
                      flex: 'none',
                      overflow: 'hidden',
                      display: 'grid',
                      placeItems: 'center',
                      background: 'linear-gradient(145deg, rgba(255,59,78,0.28), rgba(88,101,242,0.28))',
                      border: '1px solid var(--border-strong)',
                    }}
                  >
                    {liveTrack?.thumbnail ? (
                      <img src={liveTrack.thumbnail} alt="" width={56} height={56} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <Disc3 size={24} style={{ color: '#fff' }} />
                    )}
                  </div>

                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ fontWeight: 700, fontSize: 15.5, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {liveTrack?.title || demoTrack.title}
                    </div>
                    <div style={{ color: 'var(--muted)', fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {liveTrack ? `${liveTrack.author || 'Artista'} · ${liveTrack.guildName || 'Servidor'}` : demoTrack.author}
                    </div>
                  </div>

                  {!liveTrack ? (
                    <button
                      type="button"
                      className="obey-btn"
                      aria-label={demoPlaying ? 'Pausar demostración' : 'Reanudar demostración'}
                      onClick={() => setDemoPlaying(v => !v)}
                      style={{ minHeight: 38, padding: '0 12px' }}
                    >
                      {demoPlaying ? <Pause size={15} /> : <Play size={15} />}
                    </button>
                  ) : null}
                </div>

                <div className={`obey-eq ${demoPlaying || liveTrack ? 'obey-eq-live' : ''}`} aria-hidden="true">
                  {[38, 72, 54, 90, 62, 84, 46, 95, 68, 52, 86, 60, 78, 44].map((h, i) => (
                    <span
                      key={i}
                      style={{
                        height: demoPlaying || liveTrack ? `${((h + (demoIndex * 11 + i * 7)) % 75) + 22}%` : '22%',
                        opacity: demoPlaying || liveTrack ? 0.92 : 0.35,
                      }}
                    />
                  ))}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap' }}>
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
                    {DEMO_TRACKS.map((item, idx) => (
                      <button
                        key={item.tag}
                        type="button"
                        onClick={() => setDemoIndex(idx)}
                        className="obey-mono"
                        style={{
                          padding: '4px 9px',
                          borderRadius: 7,
                          fontSize: 11,
                          border: '1px solid var(--border)',
                          background: demoIndex === idx ? 'rgba(255,59,78,0.16)' : 'var(--surface)',
                          color: demoIndex === idx ? '#ff8a96' : 'var(--muted)',
                        }}
                      >
                        {item.tag}
                      </button>
                    ))}
                  </div>
                  <span className="obey-mono" style={{ fontSize: 12, color: 'var(--muted)' }}>
                    {liveTrack ? 'Stream activo' : demoTrack.duration}
                  </span>
                </div>
              </div>

              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5, color: 'var(--muted)' }}>
                  <span>Clúster NyxLink público</span>
                  <Link href="/status/" style={{ color: 'var(--accent)', fontWeight: 600 }}>
                    Ver estado completo
                  </Link>
                </div>
                <div className="obey-node-mini-grid">
                  {(health?.audioNodes?.length
                    ? health.audioNodes
                    : [
                        { id: 'nazha', label: 'Nazha', status: 'online' },
                        { id: 'millohost', label: 'MilloHost', status: 'online' },
                        { id: 'trinium-nodelink-1', label: 'Trinium 1', status: 'online' },
                        { id: 'trinium-nodelink-2', label: 'Trinium 2', status: 'online' },
                      ]
                  ).map(node => (
                    <div
                      key={node.id}
                      style={{
                        padding: '9px 11px',
                        borderRadius: 10,
                        background: 'var(--surface)',
                        border: '1px solid var(--border)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 8,
                        fontSize: 12.5,
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
                        <span className={node.status === 'online' ? 'obey-dot-live' : 'obey-dot-warn'} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontWeight: 600 }}>
                          {node.label || node.id}
                        </span>
                      </span>
                      <span className="obey-mono" style={{ fontSize: 11, color: 'var(--muted)' }}>
                        {node.status}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </motion.aside>
          </div>
        </section>

        <section className="obey-section">
          <div className="obey-container">
            <div className="obey-compare-grid">
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <span className="obey-pill obey-pill-ok" style={{ width: 'fit-content' }}>
                  <Zap size={12} /> Respuesta instantánea
                </span>
                <h2 style={{ fontSize: 17 }}>Cambios sincronizados en vivo</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>
                  Activa escudos AutoMod, guarda mensajes de bienvenida o conmuta nodos de audio desde el panel web en tiempo real.
                </p>
              </div>
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <span className="obey-pill obey-pill-signal" style={{ width: 'fit-content' }}>
                  <Trophy size={12} /> Tarjetas Canvas HD
                </span>
                <h2 style={{ fontSize: 17 }}>Personalización visual real</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>
                  Tarjetas de rango, subida de nivel, bienvenidas y leaderboards renderizados en el servidor con fondos propios.
                </p>
              </div>
              <div className="obey-card" style={{ padding: 22, display: 'grid', gap: 8 }}>
                <span className="obey-pill" style={{ width: 'fit-content' }}>
                  <Radio size={12} /> Clúster multi-nodo
                </span>
                <h2 style={{ fontSize: 17 }}>Cero cortes en tu canal de voz</h2>
                <p style={{ color: 'var(--muted)', fontSize: 13.5 }}>
                  Balanceo entre múltiples nodos NyxLink con failover transparente, autoplay inteligente y modo 24/7.
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="obey-section">
          <div className="obey-container">
            <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <span className="obey-pill obey-pill-signal">
                  <Sparkles size={13} />
                  Demostración interactiva
                </span>
                <h2 style={{ marginTop: 12, fontSize: 'clamp(24px, 3vw, 34px)', letterSpacing: '-0.03em' }}>
                  Explora lo que OBEY construye dentro de tu Discord
                </h2>
              </div>
              <a href="/panel/" className="obey-btn">
                Configurar en el panel
              </a>
            </div>

            <div className="obey-workbench">
              <div className="obey-tab-rail" role="tablist" aria-label="Módulos de OBEY">
                {SYSTEM_MODULES.map(mod => {
                  const Icon = mod.icon
                  return (
                    <button
                      key={mod.id}
                      type="button"
                      role="tab"
                      aria-selected={activeModule === mod.id}
                      className="obey-tab-btn"
                      onClick={() => setActiveModule(mod.id)}
                    >
                      <Icon size={17} style={{ color: activeModule === mod.id ? 'var(--signal)' : 'var(--muted)', flex: 'none' }} />
                      <span style={{ display: 'grid', gap: 2 }}>
                        <strong style={{ fontSize: 14 }}>{mod.title}</strong>
                        <span style={{ fontSize: 12, color: 'var(--muted)' }}>{mod.tag}</span>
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
                  transition={{ duration: 0.18 }}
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
                        background: 'rgba(255,59,78,0.12)',
                        border: '1px solid rgba(255,59,78,0.32)',
                        color: 'var(--signal)',
                      }}
                    >
                      <SelectedIcon size={20} />
                    </div>
                    <div>
                      <div style={{ fontSize: 12, color: 'var(--muted)' }}>{selectedModule.tag}</div>
                      <h3 style={{ fontSize: 21, letterSpacing: '-0.02em' }}>{selectedModule.title}</h3>
                    </div>
                  </div>

                  <p style={{ color: 'var(--muted)', fontSize: 14.5, lineHeight: 1.6 }}>
                    {selectedModule.summary}
                  </p>

                  <InteractiveModuleStage moduleId={selectedModule.id} />

                  <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 8 }}>
                    {selectedModule.highlights.map(line => (
                      <li key={line} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14 }}>
                        <Check size={15} style={{ color: 'var(--success)', marginTop: 3, flex: 'none' }} />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>

                  <div style={{ paddingTop: 14, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
                      {selectedModule.commands.map(cmd => (
                        <code
                          key={cmd}
                          className="obey-mono"
                          style={{
                            padding: '5px 10px',
                            borderRadius: 8,
                            background: 'var(--raised)',
                            border: '1px solid var(--border)',
                            fontSize: 12,
                            color: 'var(--text)',
                          }}
                        >
                          {cmd}
                        </code>
                      ))}
                    </div>
                    <Link href="/commands/" style={{ color: 'var(--accent)', fontSize: 14, fontWeight: 600 }}>
                      Ver catálogo completo
                    </Link>
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </section>

        <section className="obey-section">
          <div className="obey-container">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16, marginBottom: 22 }}>
              <div>
                <span className="obey-pill">
                  <Terminal size={13} />
                  Catálogo en tiempo real
                </span>
                <h2 style={{ marginTop: 12, fontSize: 'clamp(24px, 3vw, 34px)', letterSpacing: '-0.03em' }}>
                  {commands.length ? `${commands.length} comandos slash listos para usar` : 'Explora los comandos activos'}
                </h2>
              </div>
              <Link href="/commands/" className="obey-btn">
                Explorar catálogo completo
              </Link>
            </div>

            {commandCategories.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginBottom: 18 }}>
                {commandCategories.map(([cat, count]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCmdCat(cat)}
                    style={{
                      padding: '8px 14px',
                      borderRadius: 9,
                      border: '1px solid var(--border)',
                      background: activeCmdCat === cat ? 'var(--raised)' : 'var(--surface)',
                      borderColor: activeCmdCat === cat ? 'rgba(255,59,78,0.45)' : 'var(--border)',
                      color: activeCmdCat === cat ? 'var(--text)' : 'var(--muted)',
                      fontSize: 13.5,
                      fontWeight: 600,
                    }}
                  >
                    {cat} ({count})
                  </button>
                ))}
              </div>
            ) : null}

            <div className="obey-commands-grid">
              {previewCommands.map(cmd => (
                <motion.article
                  key={cmd.name}
                  whileHover={{ y: -3 }}
                  transition={{ duration: 0.16 }}
                  onClick={() => {
                    navigator.clipboard?.writeText(`/${cmd.name}`).then(() => toast.success(`Copiado /${cmd.name}`)).catch(() => {})
                  }}
                  className="obey-card"
                  style={{ padding: 18, display: 'grid', gap: 10, cursor: 'pointer' }}
                  title="Haz clic para copiar el comando"
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <code className="obey-mono" style={{ fontSize: 15, fontWeight: 700, color: '#fff' }}>
                      /{cmd.name}
                    </code>
                    <span style={{ fontSize: 12, padding: '2px 9px', borderRadius: 999, background: 'var(--raised)', color: 'var(--muted)', border: '1px solid var(--border)' }}>
                      {cmd.category}
                    </span>
                  </div>
                  <p style={{ color: 'var(--muted)', fontSize: 14 }}>{cmd.description || 'Comando slash operativo.'}</p>
                  {cmd.options.length > 0 ? (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                      {cmd.options.slice(0, 4).map(opt => (
                        <span
                          key={opt.name}
                          className="obey-mono"
                          style={{
                            fontSize: 11.5,
                            padding: '2px 8px',
                            borderRadius: 6,
                            background: 'var(--raised)',
                            border: '1px solid var(--border)',
                            color: 'var(--text)',
                          }}
                        >
                          {opt.name}{opt.required ? '*' : ''}
                        </span>
                      ))}
                    </div>
                  ) : null}
                </motion.article>
              ))}
            </div>
          </div>
        </section>

        <section className="obey-section">
          <div className="obey-container">
            <div className="obey-card" style={{ padding: 32, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 24 }}>
              <div style={{ display: 'grid', gap: 10, maxWidth: 620 }}>
                <span className="obey-pill obey-pill-ok" style={{ width: 'fit-content' }}>
                  <Cpu size={13} />
                  Infraestructura · SkyUltraPlus & Swallox
                </span>
                <h2 style={{ fontSize: 'clamp(22px, 2.8vw, 30px)', letterSpacing: '-0.025em' }}>
                  Lleva OBEY YOUR MASTER a tu servidor en menos de un minuto.
                </h2>
                <p style={{ color: 'var(--muted)', fontSize: 15 }}>
                  Consulta la telemetría del clúster en directo, revisa cada comando slash o entra directamente al panel web con tu cuenta de Discord.
                </p>
              </div>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
                <a href={INVITE_URL} target="_blank" rel="noreferrer" className="obey-btn obey-btn-discord">
                  Invitar bot <ExternalLink size={14} />
                </a>
                <a href="/panel/" className="obey-btn obey-btn-signal">
                  Ir al panel
                </a>
                <Link href="/status/" className="obey-btn">
                  <Activity size={14} />
                  Estado
                </Link>
              </div>
            </div>
          </div>
        </section>
      </main>
    </PublicShell>
  )
}
