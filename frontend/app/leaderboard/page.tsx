'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { LeaderboardModule } from '../../components/panel/LeaderboardModule'

function LeaderboardContent() {
  const params = useSearchParams()
  const guildId = params.get('guild') || ''

  return (
    <div className="min-h-screen bg-[#0a0a0c] text-zinc-100">
      <header className="mx-auto flex max-w-4xl items-center justify-between px-6 py-5">
        <Link href="/" className="inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">
          <ArrowLeft className="h-4 w-4" />
          Volver al inicio
        </Link>
        <Link
          href="/panel"
          className="rounded-full bg-rose-500 px-4 py-1.5 text-xs font-semibold text-white hover:bg-rose-400"
        >
          Abrir Panel
        </Link>
      </header>

      <main className="mx-auto max-w-4xl px-6 pb-20 pt-4">
        {guildId ? (
          <LeaderboardModule guildId={guildId} showPublicLink={false} />
        ) : (
          <div className="rounded-2xl border border-white/10 bg-[#121217] p-8 text-center">
            <h1 className="text-lg font-bold text-white">Clasificación del Servidor</h1>
            <p className="mt-2 text-sm text-zinc-400">
              Selecciona un servidor desde tu panel para abrir su clasificación pública en tiempo real.
            </p>
            <Link
              href="/panel?view=leaderboard"
              className="mt-5 inline-flex rounded-full bg-rose-500 px-5 py-2 text-xs font-semibold text-white hover:bg-rose-400"
            >
              Ir al Panel
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}

export default function LeaderboardPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#0a0a0c] text-zinc-400">
          Cargando clasificación…
        </div>
      }
    >
      <LeaderboardContent />
    </Suspense>
  )
}
