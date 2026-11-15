import type { Metadata } from 'next'
import type { ReactNode } from 'react'
import { Toaster } from 'sonner'
import './globals.css'

export const metadata: Metadata = {
  title: 'OBEY — Estudio Musical y Panel de Discord',
  description: 'Controla la música en vivo, explora tu biblioteca y configura tu servidor de Discord desde la web.',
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
        {children}
        <Toaster theme="dark" position="top-right" richColors />
      </body>
    </html>
  )
}
