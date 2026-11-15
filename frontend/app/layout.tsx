import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import { MotionRoot } from '../components/MotionRoot'
import './globals.css'

export const metadata: Metadata = {
  title: 'OBEY YOUR MASTER — Estudio Musical y Panel de Discord',
  description: 'Controla música en vivo, moderación, logs, bienvenida, tickets y playlists desde la web.',
  icons: {
    icon: '/wild-joker.png',
    shortcut: '/wild-joker.png',
    apple: '/wild-joker.png',
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es" className="dark">
      <body className="min-h-screen bg-[#0a0a0c] text-zinc-100 antialiased selection:bg-rose-500/30 selection:text-white">
        <MotionRoot>
          {children}
          <Toaster theme="dark" position="top-right" richColors />
        </MotionRoot>
      </body>
    </html>
  )
}
