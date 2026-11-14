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
  Hammer,
  LayoutDashboard,
  Pause,
  Play,
  Radio,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trophy,
  Vote,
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

const SYSTEM_MODULES = [
  {
    id: 'audio',
    title: 'Audio NyxLink Hi-Fi',
    tag: 'Streaming multi-nodo',
    summary:
      'Motor de reproducción distribuido con failover automático entre nodos, modo 24/7 persistente, autoplay por similitud, letras sincronizadas y 14 filtros de audio.',
    highlights: [
      'Conmutación transparente entre nodos NyxLink sin cortar la cola',
      'Cola sincronizada en tiempo real entre Discord y el reproductor web',
      'Playlists personales, favoritos y búsqueda directa desde panel',
    ],
    commands: ['/music play', '/247', '/autoplay', '/music filter', '/playlist create'],
    icon: AudioLines,
  },
  {
    id: 'panel',
    title: 'Panel Web Unificado',
    tag: 'Control en navegador',
    summary:
      'Gestiona música, nodos dedicados, bienvenida, registros de auditoría, fondos de tarjetas y plantillas de servidor con permisos verificados vía Discord OAuth.',
    highlights: [
      '9 vistas sincronizadas por servidor sin recargar la sesión',
      'Control en vivo de volumen, seek, cola, letras y favoritos',
      'Cambios guardados en MongoDB reflejados al instante en Discord',
    ],
    commands: ['/panel', '/config view', '/logs setup'],
    icon: LayoutDashboard,
  },
  {
    id: 'moderation',
    title: 'Moderación & Anti-Raid',
    tag: 'Seguridad de comunidad',
    summary:
      'Protección activa ante raids y evasión de sanciones: historial de casos, advertencias escalables, silencio persistente y auditoría detallada por categorías.',
    highlights: [
      'Registro configurable de voz, mensajes, roles, canales e ingresos',
      'Historial trazable de sanciones por usuario y moderador',
      'Controles automáticos de permisos y protección anti-nuke',
    ],
    commands: ['/moderation warn', '/moderation mute', '/moderation ban', '/logs'],
    icon: ShieldCheck,
  },
  {
    id: 'cards',
    title: 'Niveles, XP & Tarjetas Canvas',
    tag: 'Renderizado en servidor',
    summary:
      'Progresión por actividad de texto y voz con recompensas automáticas de rol, rankings dedicados y tarjetas visuales personalizables desde la web.',
    highlights: [
      'Tarjetas Canvas V6 de bienvenida, perfil, rango y subida de nivel',
      'Marcos y fondos editables por servidor desde la vista Tarjetas',
      'Clasificaciones independientes de XP y tiempo en canal de voz',
    ],
    commands: ['/rank profile', '/rank leaderboard', '/welcome setup'],
    icon: Trophy,
  },
  {
    id: 'economy',
    title: 'Economía, Tienda & Sorteos',
    tag: 'Retención activa',
    summary:
      'Ciclo económico completo con cartera, banco, tienda configurable por servidor, misiones y sorteos automáticos con validación de requisitos.',
    highlights: [
      'Balances separados en efectivo y banco con transferencias seguras',
      'Tienda de roles e inventario integrada con el progreso del servidor',
      'Sorteos automatizados con historial y re-sorteo al instante',
    ],
    commands: ['/economy balance', '/economy daily', '/giveaway start'],
    icon: Coins,
  },
  {
    id: 'builder',
    title: 'Server Builder & Plantillas',
    tag: 'Arquitectura asistida',
    summary:
      'Analiza la estructura actual de canales y roles del servidor para proponer mejoras, aplicar plantillas ordenadas y verificar permisos antes de ejecutar cambios.',
    highlights: [
      'Diagnóstico de canales, categorías y jerarquía de roles',
      'Vista previa de cambios antes de aplicar en Discord',
      'Sincronizado con el módulo Builder dentro del panel web',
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
                Audio multi-nodo y consola total para tu comunidad Discord.
              </h1>

              <p className="obey-hero-lead">
                OBEY YOUR MASTER unifica reproducción de música NyxLink 24/7, moderación con historial, economía,
                tarjetas Canvas en tiempo real y un panel web sincronizado directamente con tu servidor.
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
            <div style={{ marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', flexWrap: 'wrap', gap: 16 }}>
              <div>
                <span className="obey-pill obey-pill-signal">
                  <Sparkles size={13} />
                  Arquitectura modular
                </span>
                <h2 style={{ marginTop: 12, fontSize: 'clamp(24px, 3vw, 34px)', letterSpacing: '-0.03em' }}>
                  Sistemas diseñados para comunidades exigentes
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
                  style={{ padding: 28, display: 'grid', gap: 22 }}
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
                    <h3 style={{ fontSize: 22, letterSpacing: '-0.02em' }}>{selectedModule.title}</h3>
                  </div>
                </div>

                <p style={{ color: 'var(--muted)', fontSize: 15.5, lineHeight: 1.65 }}>
                  {selectedModule.summary}
                </p>

                <ul style={{ listStyle: 'none', padding: 0, margin: 0, display: 'grid', gap: 10 }}>
                  {selectedModule.highlights.map(line => (
                    <li key={line} style={{ display: 'flex', alignItems: 'flex-start', gap: 10, fontSize: 14.5 }}>
                      <Check size={16} style={{ color: 'var(--success)', marginTop: 3, flex: 'none' }} />
                      <span>{line}</span>
                    </li>
                  ))}
                </ul>

                <div style={{ paddingTop: 16, borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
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
                          fontSize: 12.5,
                          color: 'var(--text)',
                        }}
                      >
                        {cmd}
                      </code>
                    ))}
                  </div>
                  <Link href="/commands/" style={{ color: 'var(--accent)', fontSize: 14, fontWeight: 600 }}>
                    Ver parámetros en el catálogo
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
