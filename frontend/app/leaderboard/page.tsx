'use client'

import { Suspense } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { motion } from 'framer-motion'
import { Trophy } from 'lucide-react'
import { PublicFooter, PublicNavbar } from '../../components/PublicChrome'
import { LeaderboardModule } from '../../components/panel/LeaderboardModule'
import { OBEY_LINKS } from '../../lib/use-public-health'

function LeaderboardContent() {
  const params = useSearchParams()
  const guildId = params.get('guild') || ''

  return (
    <div className="flex min-h-screen flex-col bg-[#0a0a0c] text-zinc-100">
      <PublicNavbar active="leaderboard" />

      <main className="mx-auto w-full max-w-4xl flex-1 px-6 pb-20 pt-8">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
        >
          {guildId ? (
            <LeaderboardModule guildId={guildId} showPublicLink={false} />
          ) : (
            <div className="rounded-3xl border border-white/10 bg-gradient-to-br from-[#171117] via-[#121217] to-[#0d0d11] p-10 text-center">
              <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-500/15 text-rose-400">
                <Trophy className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-bold text-white">Clasificación del Servidor</h1>
              <p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">
                Selecciona uno de tus servidores en el panel para ver su ranking de experiencia, niveles y actividad en vivo.
              </p>
              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <Link
                  href="/panel?view=leaderboard"
                  className="inline-flex rounded-full bg-rose-500 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-rose-500/25 transition hover:bg-rose-400"
                >
                  Ir al Panel
                </Link>
                <a
                  href={OBEY_LINKS.supportServer}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex rounded-full border border-white/15 bg-white/5 px-5 py-2.5 text-xs font-semibold text-zinc-200 transition hover:bg-white/10"
                >
                  Unirme al Soporte OBEY
                </a>
              </div>
            </div>
          )}
        </motion.div>
      </main>

      <PublicFooter />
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
