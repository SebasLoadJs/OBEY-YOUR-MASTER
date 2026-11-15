'use client'

import { useEffect, useState } from 'react'
import { Blocks, CheckCircle2, Radio } from 'lucide-react'
import { toast } from 'sonner'
import { request } from '../../lib/api'

type AudioNode = {
  id: string
  name?: string
  connected?: boolean
  ready?: boolean
  ping?: number
  players?: number
  selected?: boolean
}

export function NodesModule({
  guildId,
  csrfToken,
}: {
  guildId: string
  csrfToken: string
}) {
  const [nodes, setNodes] = useState<AudioNode[]>([])
  const [notice, setNotice] = useState<string | null>(null)

  useEffect(() => {
    request<{ nodes?: AudioNode[] }>(`/api/player/${guildId}/nodes`)
      .then((res) => setNodes(res.nodes || []))
      .catch(() => setNodes([]))
  }, [guildId])

  const selectNode = async (nodeId: string) => {
    try {
      await request(`/api/player/${guildId}/nodes`, {
        method: 'POST',
        csrfToken,
        body: { nodeId },
      })
      setNodes((prev) => prev.map((n) => ({ ...n, selected: n.id === nodeId })))
      setNotice(`Nodo "${nodeId}" asignado al servidor.`)
      toast.success(`Nodo asignado: ${nodeId}`)
    } catch {
      setNotice('No pude cambiar el nodo de audio.')
      toast.error('No pude cambiar el nodo de audio')
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Radio className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Nodos de Audio Lavalink</h1>
          <p className="text-xs text-zinc-400">Estado en vivo, latencia y selección de nodo preferido</p>
        </div>
      </div>

      {notice ? (
        <p className="rounded-xl border border-white/10 bg-white/5 px-3.5 py-2 text-xs text-zinc-200">{notice}</p>
      ) : null}

      <div className="grid gap-3 sm:grid-cols-2">
        {nodes.map((node) => (
          <div
            key={node.id}
            className={`rounded-2xl border p-5 transition ${
              node.selected ? 'border-rose-500/50 bg-rose-500/10' : 'border-white/10 bg-[#121217]'
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">{node.name || node.id}</h2>
              <span className={`text-xs font-semibold ${node.ready || node.connected ? 'text-emerald-400' : 'text-amber-400'}`}>
                {node.ready || node.connected ? 'En línea' : 'Reconectando'}
              </span>
            </div>
            <p className="mt-1 text-xs text-zinc-400">
              Latencia: {typeof node.ping === 'number' ? `${node.ping} ms` : '—'} · Players: {node.players ?? 0}
            </p>
            <button
              type="button"
              onClick={() => void selectNode(node.id)}
              className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              {node.selected ? <CheckCircle2 className="h-3.5 w-3.5 text-rose-400" /> : null}
              {node.selected ? 'Nodo activo' : 'Usar este nodo'}
            </button>
          </div>
        ))}
      </div>
    </div>
  )
}

const V6_BRAND_CARDS: Array<{ id: string; name: string; image: string; subtitle: string }> = [
  { id: 'v6-welcome', name: 'OBEY v6 Bienvenida', image: '/brand/obey_welcome_base.webp', subtitle: 'Canvas oficial 1772×886' },
  { id: 'v6-farewell', name: 'OBEY v6 Despedida', image: '/brand/obey_farewell_base.webp', subtitle: 'Canvas oficial 1772×886' },
  { id: 'v6-profile', name: 'OBEY v6 Perfil', image: '/brand/obey_profile_base.webp', subtitle: 'Tarjeta de rango y medallas' },
  { id: 'v6-music', name: 'OBEY v6 Now Playing', image: '/brand/obey_music_base.webp', subtitle: 'Carátula en vivo del reproductor' },
]

const V6_BADGES = [
  { id: 'crown', label: 'Corona', image: '/brand/badges/obey_badge_crown.png' },
  { id: 'diamond', label: 'Diamante', image: '/brand/badges/obey_badge_diamond.png' },
  { id: 'flame', label: 'Llama', image: '/brand/badges/obey_badge_flame.png' },
  { id: 'gaming', label: 'Gaming', image: '/brand/badges/obey_badge_gaming.png' },
  { id: 'music', label: 'Música', image: '/brand/badges/obey_badge_music.png' },
  { id: 'star', label: 'Estrella', image: '/brand/badges/obey_badge_star.png' },
]

export function CardsModule({
  guildId,
}: {
  guildId: string
}) {
  const [assets, setAssets] = useState<Array<{ id: string; name?: string; image?: string; subtitle?: string }>>(V6_BRAND_CARDS)

  useEffect(() => {
    request<{ assets?: Array<{ id: string; name?: string; url?: string }> }>(`/api/cards/${guildId}`)
      .then((res) => {
        const remote = (res.assets || []).map((a) => ({
          id: a.id,
          name: a.name || a.id,
          image: a.url,
          subtitle: 'Asset v6 del servidor',
        }))
        setAssets(remote.length > 0 ? remote : V6_BRAND_CARDS)
      })
      .catch(() => setAssets(V6_BRAND_CARDS))
  }, [guildId])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <img src="/obey-icons/icon_image.svg" alt="" className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Tarjetas Visuales OBEY v6</h1>
          <p className="text-xs text-zinc-400">Plantillas oficiales v6 para bienvenida, despedida, perfil y música</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {assets.map((asset) => (
          <div key={asset.id} className="overflow-hidden rounded-2xl border border-white/10 bg-[#121217] p-4">
            <div className="relative aspect-video overflow-hidden rounded-xl border border-white/10 bg-zinc-950">
              {asset.image ? (
                <img src={asset.image} alt={asset.name || asset.id} className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full items-center justify-center bg-gradient-to-br from-rose-950/60 to-zinc-900 text-xs font-semibold text-zinc-300">
                  {asset.name || asset.id}
                </div>
              )}
            </div>
            <p className="mt-3 text-sm font-semibold text-white">{asset.name || asset.id}</p>
            {asset.subtitle ? <p className="mt-0.5 text-xs text-zinc-400">{asset.subtitle}</p> : null}
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-white/10 bg-[#121217] p-4">
        <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">Insignias de Perfil v6</p>
        <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-6">
          {V6_BADGES.map((badge) => (
            <div key={badge.id} className="flex flex-col items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] p-3">
              <img src={badge.image} alt={badge.label} className="h-9 w-9 object-contain" />
              <span className="text-[11px] font-medium text-zinc-300">{badge.label}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

export function BuilderModule({
  guildId,
}: {
  guildId: string
}) {
  const [templates, setTemplates] = useState<Array<{ id: string; name: string }>>([])

  useEffect(() => {
    request<{ templates?: Array<{ id: string; name: string }> }>(`/api/architect/${guildId}/templates`)
      .then((res) => setTemplates(res.templates || []))
      .catch(() => setTemplates([]))
  }, [guildId])

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <div className="rounded-xl bg-rose-500/15 p-2.5 text-rose-400">
          <Blocks className="h-5 w-5" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Constructor de Servidor (Architect)</h1>
          <p className="text-xs text-zinc-400">Plantillas de canales/roles y puntos de restauración</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        {templates.map((tpl) => (
          <div key={tpl.id} className="rounded-2xl border border-white/10 bg-[#121217] p-5">
            <h2 className="text-sm font-bold text-white">{tpl.name}</h2>
            <p className="mt-1 text-xs text-zinc-400">ID: {tpl.id}</p>
          </div>
        ))}
      </div>
    </div>
  )
}
