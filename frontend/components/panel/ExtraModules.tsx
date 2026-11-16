'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  Blocks,
  CheckCircle2,
  History,
  Image as ImageIcon,
  Layers,
  Loader2,
  Radio,
  RefreshCw,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react'
import { ApiError, request } from '../../lib/api'
import { CustomSelect } from '../CustomSelect'
import { OBEY_INPUT_CLASS } from '../ui/Controls'

interface AudioNodeItem {
  id: string
  label: string
  visibility?: 'public' | 'private'
  status: 'online' | 'disabled' | 'connecting' | 'offline' | string
  version: string | null
  ping?: number | null
  players?: number | null
  playingPlayers?: number | null
  cpuLoad?: number | null
  memoryMb?: number | null
}

interface NodesViewResponse {
  preferenceId?: string
  currentId?: string
  nodes?: AudioNodeItem[]
}

export function NodesModule({ guildId, csrfToken }: { guildId: string; csrfToken: string }) {
  const [data, setData] = useState<NodesViewResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [switchingId, setSwitchingId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)

  const load = useCallback(
    async (silent = false) => {
      if (!silent) setLoading(true)
      try {
        const res = await request<NodesViewResponse>(`/api/player/${guildId}/nodes`)
        setData(res)
        setError(null)
      } catch {
        if (!silent) setError('No se pudo obtener el estado de los nodos de audio.')
      } finally {
        if (!silent) setLoading(false)
      }
    },
    [guildId]
  )

  useEffect(() => {
    void load(false)
    const timer = setInterval(() => {
      if (typeof document === 'undefined' || document.visibilityState === 'visible') {
        void load(true)
      }
    }, 10_000)
    return () => clearInterval(timer)
  }, [load])

  const selectNode = async (nodeId: string) => {
    setSwitchingId(nodeId)
    setError(null)
    setNotice(null)
    try {
      const updated = await request<NodesViewResponse>(`/api/player/${guildId}/nodes`, {
        method: 'POST',
        csrfToken,
        body: { nodeId },
      })
      setData(updated)
      setNotice(
        nodeId === 'auto'
          ? 'Modo automático activado: OBEY elegirá el mejor nodo en línea.'
          : `Preferencia de nodo actualizada a ${nodeId}.`
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cambiar de nodo.')
    } finally {
      setSwitchingId(null)
    }
  }

  const nodes = data?.nodes || []
  const preferenceId = data?.preferenceId || 'auto'
  const currentId = data?.currentId || ''
  const onlineCount = nodes.filter((n) => n.status === 'online').length

  return (
    <div className="space-y-4 rounded-2xl border border-white/10 bg-[#09090c] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
            <Radio className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Nodos de Audio Lavalink</h2>
            <p className="text-xs text-zinc-400">
              {onlineCount} de {nodes.length} nodos activos • Actualización en vivo cada 10s
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={switchingId !== null}
            onClick={() => void selectNode('auto')}
            className={`rounded-xl border px-3 py-2 text-xs font-bold transition ${
              preferenceId === 'auto'
                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
                : 'border-white/10 bg-white/5 text-zinc-300 hover:bg-white/10'
            }`}
          >
            {switchingId === 'auto' ? 'Aplicando…' : 'Modo Automático (Auto)'}
          </button>
          <button
            type="button"
            onClick={() => void load(false)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {loading ? (
        <div className="flex h-32 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
        </div>
      ) : nodes.length === 0 ? (
        <div className="rounded-xl border border-white/5 bg-black/20 p-6 text-center text-sm text-zinc-400">
          No hay nodos configurados en el cluster de música.
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {nodes.map((node) => {
            const isOnline = node.status === 'online'
            const isActive = currentId === node.id
            const isPreferred = preferenceId === node.id
            const statusLabel =
              node.status === 'online'
                ? 'En línea'
                : node.status === 'connecting'
                  ? 'Conectando'
                  : node.status === 'disabled'
                    ? 'Deshabilitado'
                    : 'Fuera de línea'

            return (
              <div
                key={node.id}
                className={`flex items-center justify-between gap-3 rounded-xl border p-4 transition ${
                  isActive
                    ? 'border-rose-500/40 bg-rose-500/5'
                    : 'border-white/5 bg-black/30'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`h-2.5 w-2.5 rounded-full ${
                        isOnline
                          ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                          : node.status === 'connecting'
                            ? 'bg-amber-400'
                            : 'bg-zinc-600'
                      }`}
                    />
                    <span className="truncate text-sm font-bold text-white">{node.label || node.id}</span>
                    {node.visibility === 'private' && (
                      <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-semibold text-zinc-300">
                        Interno
                      </span>
                    )}
                    {isActive && (
                      <span className="rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-200">
                        Activo ahora
                      </span>
                    )}
                    {isPreferred && (
                      <span className="rounded-full bg-emerald-500/20 px-2 py-0.5 text-[10px] font-bold text-emerald-200">
                        Preferido
                      </span>
                    )}
                  </div>
                  <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                    <span>{statusLabel}</span>
                    {node.version ? <span>• v{node.version}</span> : null}
                    {typeof node.ping === 'number' ? (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[11px] font-bold ${
                          node.ping <= 65
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : node.ping <= 140
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {node.ping} ms
                      </span>
                    ) : null}
                    {typeof node.players === 'number' ? (
                      <span>
                        •{' '}
                        {typeof node.playingPlayers === 'number'
                          ? `${node.playingPlayers}/${node.players} players`
                          : `${node.players} players`}
                      </span>
                    ) : null}
                    {typeof node.cpuLoad === 'number' ? <span>• {node.cpuLoad}% CPU</span> : null}
                    {typeof node.memoryMb === 'number' ? <span>• {node.memoryMb} MB</span> : null}
                  </div>
                </div>
                <button
                  type="button"
                  disabled={node.visibility === 'private' || !isOnline || isPreferred || switchingId !== null}
                  onClick={() => void selectNode(node.id)}
                  className="shrink-0 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-rose-500 hover:border-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  {node.visibility === 'private' ? 'Modo automático' : switchingId === node.id ? 'Cambiando…' : isPreferred ? 'Seleccionado' : 'Usar nodo'}
                </button>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}

type CardSlot = 'welcome' | 'welcomeDm' | 'leave' | 'leaveDm'

interface CardAsset {
  id: string
  name: string
  hash?: string
  width?: number
  height?: number
  bytes?: number
  createdAt?: string
}

interface CardsStateResponse {
  revision: string
  limit: number
  assets: CardAsset[]
  selections: Record<CardSlot, string | null>
}

interface CardPreviewResponse {
  image: string | null
  text?: string
  warning?: string | null
  slot?: string
  preview?: boolean
}

const SLOT_OPTIONS: Array<{ id: CardSlot; label: string; hint: string }> = [
  { id: 'welcome', label: 'Bienvenida en Canal', hint: 'Canvas público al entrar un miembro.' },
  { id: 'welcomeDm', label: 'Bienvenida por MD', hint: 'Canvas privado en mensaje directo.' },
  { id: 'leave', label: 'Despedida en Canal', hint: 'Canvas al salir del servidor.' },
  { id: 'leaveDm', label: 'Despedida por MD', hint: 'Canvas de despedida por MD.' },
]

export function CardsModule({ guildId, csrfToken }: { guildId: string; csrfToken: string }) {
  const [cardsData, setCardsData] = useState<CardsStateResponse | null>(null)
  const [loading, setLoading] = useState(true)
  const [selectedSlot, setSelectedSlot] = useState<CardSlot>('welcome')
  const [previewName, setPreviewName] = useState('Usuario Demo')
  const [previewData, setPreviewData] = useState<CardPreviewResponse | null>(null)
  const [previewLoading, setPreviewLoading] = useState(false)
  const [savingSlot, setSavingSlot] = useState(false)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [notice, setNotice] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const runPreview = useCallback(
    async (slot: CardSlot, assetId: string | null, memberName: string) => {
      setPreviewLoading(true)
      try {
        const res = await request<CardPreviewResponse>(`/api/cards/${guildId}/preview`, {
          method: 'POST',
          csrfToken,
          body: { slot, assetId, name: memberName.trim() || 'Usuario Demo' },
        })
        setPreviewData(res)
      } catch (err) {
        setPreviewData(null)
        setError(err instanceof Error ? err.message : 'No se pudo generar la vista previa Canvas.')
      } finally {
        setPreviewLoading(false)
      }
    },
    [guildId, csrfToken]
  )

  const loadCards = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await request<CardsStateResponse>(`/api/cards/${guildId}`)
      setCardsData(res)
      const currentAsset = res.selections?.[selectedSlot] ?? null
      void runPreview(selectedSlot, currentAsset, previewName)
    } catch {
      setError('No se pudo cargar el gestor de tarjetas Canvas.')
    } finally {
      setLoading(false)
    }
  }, [guildId, selectedSlot, previewName, runPreview])

  useEffect(() => {
    void loadCards()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [guildId])

  const currentSelection = cardsData?.selections?.[selectedSlot] ?? null

  const handleSlotChange = (nextSlot: CardSlot) => {
    setSelectedSlot(nextSlot)
    const assetForSlot = cardsData?.selections?.[nextSlot] ?? null
    void runPreview(nextSlot, assetForSlot, previewName)
  }

  const handleSelectionChange = async (nextAssetId: string) => {
    if (!cardsData) return
    const normalized = nextAssetId === '__default__' ? null : nextAssetId
    setSavingSlot(true)
    setError(null)
    setNotice(null)
    try {
      const updated = await request<CardsStateResponse>(`/api/cards/${guildId}/selection`, {
        method: 'PUT',
        csrfToken,
        body: {
          slot: selectedSlot,
          assetId: normalized,
          revision: cardsData.revision,
        },
      })
      setCardsData(updated)
      setNotice('Fondo de tarjeta Canvas actualizado.')
      await runPreview(selectedSlot, updated.selections?.[selectedSlot] ?? normalized, previewName)
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setError('Las tarjetas cambiaron en otra sesión. Recargando estado actual…')
        await loadCards()
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo asignar el fondo.')
      }
    } finally {
      setSavingSlot(false)
    }
  }

  const handleUpload = async (file: File | undefined) => {
    if (!file || !cardsData) return
    setUploading(true)
    setError(null)
    setNotice(null)
    try {
      const buffer = await file.arrayBuffer()
      const url = `/api/cards/${guildId}/assets?name=${encodeURIComponent(file.name)}&revision=${encodeURIComponent(cardsData.revision)}`
      const res = await fetch(url, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/octet-stream',
          'x-csrf-token': csrfToken,
        },
        body: buffer,
      })
      const payload = (await res.json().catch(() => null)) as (CardsStateResponse & { message?: string; error?: string }) | null
      if (!res.ok || !payload) {
        throw new Error(payload?.message || payload?.error || `Error al subir imagen (${res.status})`)
      }
      setCardsData(payload)
      setNotice(`Fondo "${file.name}" subido y listo para usar en Canvas.`)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error subiendo fondo.')
    } finally {
      setUploading(false)
      if (fileInputRef.current) fileInputRef.current.value = ''
    }
  }

  const handleDeleteAsset = async (assetId: string) => {
    if (!cardsData) return
    setError(null)
    setNotice(null)
    try {
      const updated = await request<CardsStateResponse>(`/api/cards/${guildId}/assets/${assetId}`, {
        method: 'DELETE',
        csrfToken,
        body: { revision: cardsData.revision },
      })
      setCardsData(updated)
      setNotice('Fondo eliminado.')
      await runPreview(selectedSlot, updated.selections?.[selectedSlot] ?? null, previewName)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo eliminar el fondo.')
    }
  }

  if (loading) {
    return (
      <div className="flex h-64 items-center justify-center rounded-2xl border border-white/10 bg-[#121216]">
        <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
      </div>
    )
  }

  const assets = cardsData?.assets || []

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-[#121216] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Estudio de Tarjetas Canvas</h2>
            <p className="text-xs text-zinc-400">
              Renderizado real del motor Canvas del bot ({assets.length}/{cardsData?.limit ?? 8} fondos guardados)
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => void handleUpload(e.target.files?.[0])}
          />
          <button
            type="button"
            disabled={uploading || assets.length >= (cardsData?.limit ?? 8)}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2 text-xs font-bold text-white shadow-lg shadow-rose-500/20 transition hover:bg-rose-400 disabled:opacity-40"
          >
            {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
            Subir Fondo
          </button>
          <button
            type="button"
            onClick={() => void loadCards()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Actualizar
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1.35fr_1fr]">
        <div className="space-y-3 rounded-xl border border-white/10 bg-black/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-zinc-400">
              Vista previa Canvas en vivo
            </span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={previewName}
                onChange={(e) => setPreviewName(e.target.value)}
                placeholder="Miembro de prueba"
                className={`${OBEY_INPUT_CLASS} !w-40 !rounded-lg !px-2.5 !py-1 !text-xs`}
              />
              <button
                type="button"
                disabled={previewLoading}
                onClick={() => void runPreview(selectedSlot, currentSelection, previewName)}
                className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/10 disabled:opacity-50"
              >
                {previewLoading ? <Loader2 className="h-3 w-3 animate-spin" /> : <Sparkles className="h-3 w-3 text-rose-400" />}
                Renderizar
              </button>
            </div>
          </div>

          <div className="relative flex min-h-[220px] items-center justify-center overflow-hidden rounded-xl border border-white/10 bg-[#0d0d11]">
            {previewLoading ? (
              <div className="flex flex-col items-center gap-2 text-xs text-zinc-400">
                <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
                Generando imagen Canvas…
              </div>
            ) : previewData?.image ? (
              <img
                src={`data:image/png;base64,${previewData.image}`}
                alt={`Vista previa Canvas ${selectedSlot}`}
                className="h-auto w-full object-contain"
              />
            ) : (
              <div className="p-6 text-center text-xs text-zinc-400">
                {previewData?.text || 'Este slot enviará solo texto sin tarjeta Canvas adjunta.'}
              </div>
            )}
          </div>

          {previewData?.warning && (
            <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-[11px] text-amber-200">
              {previewData.warning}
            </div>
          )}
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Evento / Slot a configurar
            </label>
            <CustomSelect
              ariaLabel="Evento / Slot a configurar"
              value={selectedSlot}
              onChange={(val) => handleSlotChange(val as CardSlot)}
              options={SLOT_OPTIONS.map((slot) => ({
                value: slot.id,
                label: slot.label,
                subtitle: slot.hint,
              }))}
            />
            <p className="text-[11px] text-zinc-500">
              {SLOT_OPTIONS.find((s) => s.id === selectedSlot)?.hint}
            </p>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Fondo Canvas seleccionado
            </label>
            <CustomSelect
              ariaLabel="Fondo Canvas seleccionado"
              disabled={savingSlot}
              value={currentSelection === null ? '__default__' : currentSelection}
              onChange={(val) => void handleSelectionChange(val)}
              options={[
                { value: '__default__', label: 'Predeterminado / Sin fondo personalizado' },
                { value: 'legacy', label: 'Estilo clásico heredado (Legacy)' },
                ...assets.map((asset) => ({
                  value: asset.id,
                  label: `Fondo subido: ${asset.name}`,
                })),
              ]}
            />
          </div>

          <div className="space-y-2">
            <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              Biblioteca de fondos ({assets.length})
            </div>
            {assets.length === 0 ? (
              <div className="rounded-xl border border-dashed border-white/10 bg-black/20 p-4 text-center text-xs text-zinc-500">
                Aún no has subido fondos personalizados. Sube una imagen PNG, JPG o WEBP para usarla en tus tarjetas Canvas.
              </div>
            ) : (
              <div className="grid max-h-60 gap-2 overflow-y-auto pr-1">
                {assets.map((asset) => {
                  const selected = currentSelection === asset.id
                  return (
                    <div
                      key={asset.id}
                      className={`flex items-center justify-between gap-3 rounded-xl border p-2.5 transition ${
                        selected ? 'border-rose-500/40 bg-rose-500/10' : 'border-white/5 bg-black/20'
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <img
                          src={`/api/cards/${guildId}/assets/${asset.id}`}
                          alt={asset.name}
                          className="h-10 w-16 shrink-0 rounded-lg border border-white/10 object-cover"
                        />
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-white">{asset.name}</div>
                          <div className="text-[11px] text-zinc-500">
                            {asset.width && asset.height ? `${asset.width}×${asset.height}` : 'Imagen'}
                            {asset.bytes ? ` • ${Math.round(asset.bytes / 1024)} KB` : ''}
                          </div>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <button
                          type="button"
                          disabled={savingSlot || selected}
                          onClick={() => void handleSelectionChange(asset.id)}
                          className="rounded-lg border border-white/10 bg-white/5 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-rose-500 disabled:opacity-40"
                        >
                          {selected ? 'Activo' : 'Usar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAsset(asset.id)}
                          aria-label={`Eliminar ${asset.name}`}
                          className="rounded-lg border border-rose-500/20 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500 hover:text-white"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

interface ArchitectStateResponse {
  ok?: boolean
  snapshot?: {
    revision?: string
    roles?: Array<unknown>
    channels?: Array<unknown>
  } | null
  draft?: {
    draftRevision?: number
    blueprint?: {
      baseRevision?: string
      roles?: Array<unknown>
      channels?: Array<unknown>
    }
  } | null
  draftStale?: boolean
  storageAvailable?: boolean
  applyAvailable?: boolean
}

interface ArchitectTemplate {
  id: string
  name: string
  description?: string
  roleCount?: number
  channelCount?: number
}

interface RestorePoint {
  id: string
  createdAt?: string
  summary?: string
}

export function BuilderModule({ guildId }: { guildId: string }) {
  const [architect, setArchitect] = useState<ArchitectStateResponse | null>(null)
  const [templates, setTemplates] = useState<ArchitectTemplate[]>([])
  const [restorePoints, setRestorePoints] = useState<RestorePoint[]>([])
  const [selectedTemplateId, setSelectedTemplateId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const [stateRes, tplRes, restoreRes] = await Promise.all([
        request<ArchitectStateResponse>(`/api/architect/${guildId}`).catch(() => null),
        request<{ templates?: ArchitectTemplate[] }>(`/api/architect/${guildId}/templates`).catch(() => ({
          templates: [],
        })),
        request<{ points?: RestorePoint[] }>(`/api/architect/${guildId}/restore-points`).catch(() => ({
          points: [],
        })),
      ])
      setArchitect(stateRes)
      const tpls = tplRes.templates || []
      setTemplates(tpls)
      if (!selectedTemplateId && tpls[0]?.id) setSelectedTemplateId(tpls[0].id)
      setRestorePoints(restoreRes.points || [])
    } catch {
      setError('No se pudo cargar el estado del constructor de servidor.')
    } finally {
      setLoading(false)
    }
  }, [guildId, selectedTemplateId])

  useEffect(() => {
    void load()
  }, [load])

  const selectedTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0] || null,
    [templates, selectedTemplateId]
  )

  return (
    <div className="space-y-5 rounded-2xl border border-white/10 bg-[#121216] p-6">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-rose-500/10 text-rose-400">
            <Blocks className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Constructor de Servidor (Architect)</h2>
            <p className="text-xs text-zinc-400">
              Instantánea actual, borradores, plantillas y puntos de restauración del servidor.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Actualizar
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex h-36 items-center justify-center">
          <Loader2 className="h-6 w-6 animate-spin text-rose-400" />
        </div>
      ) : (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-white/5 bg-black/30 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                <Layers className="h-4 w-4 text-rose-400" />
                Estructura Actual
              </div>
              <div className="mt-2 text-lg font-bold text-white">
                {architect?.snapshot?.channels?.length ?? 0} canales • {architect?.snapshot?.roles?.length ?? 0} roles
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                Revisión: {architect?.snapshot?.revision ? architect.snapshot.revision.slice(0, 12) : 'Sin lectura'}
              </div>
            </div>

            <div className="rounded-xl border border-white/5 bg-black/30 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                Borrador y Aplicación
              </div>
              <div className="mt-2 text-lg font-bold text-white">
                {architect?.draft ? `Borrador r${architect.draft.draftRevision ?? 1}` : 'Sin borrador activo'}
              </div>
              <div className="mt-1 text-[11px] text-zinc-500">
                {architect?.draftStale
                  ? 'Desactualizado frente al servidor'
                  : architect?.applyAvailable
                    ? 'Motor listo para aplicar cambios'
                    : 'Solo lectura / almacenamiento pendiente'}
              </div>
            </div>

            <div className="rounded-xl border border-white/5 bg-black/30 p-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-zinc-400">
                <History className="h-4 w-4 text-sky-400" />
                Puntos de Restauración
              </div>
              <div className="mt-2 text-lg font-bold text-white">{restorePoints.length} guardados</div>
              <div className="mt-1 text-[11px] text-zinc-500">
                {restorePoints[0]?.createdAt
                  ? `Último: ${new Date(restorePoints[0].createdAt).toLocaleString('es-ES')}`
                  : 'Se generan antes de aplicar cambios.'}
              </div>
            </div>
          </div>

          <div className="space-y-3 rounded-xl border border-white/5 bg-black/20 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Explorar Plantilla de Arquitectura
              </label>
              <div className="w-64 max-w-full">
                <CustomSelect
                  variant="compact"
                  align="right"
                  ariaLabel="Explorar plantilla de arquitectura"
                  value={selectedTemplate?.id || ''}
                  onChange={setSelectedTemplateId}
                  placeholder="Sin plantillas disponibles"
                  options={
                    templates.length === 0
                      ? [{ value: '', label: 'Sin plantillas disponibles' }]
                      : templates.map((tpl) => ({ value: tpl.id, label: tpl.name }))
                  }
                />
              </div>
            </div>

            {selectedTemplate && (
              <div className="rounded-xl border border-white/10 bg-[#15151b] p-4">
                <div className="text-sm font-bold text-white">{selectedTemplate.name}</div>
                <p className="mt-1 text-xs text-zinc-400">
                  {selectedTemplate.description || 'Plantilla estructural lista para servidor de Discord.'}
                </p>
                {(selectedTemplate.roleCount || selectedTemplate.channelCount) && (
                  <div className="mt-2 text-[11px] font-mono text-rose-300">
                    {selectedTemplate.roleCount ?? 0} roles • {selectedTemplate.channelCount ?? 0} canales
                  </div>
                )}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  )
}
