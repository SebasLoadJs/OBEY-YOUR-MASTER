import type { Metadata } from 'next'
import './globals.css'
import { MotionProvider } from '../components/motion-provider'

export const metadata: Metadata = {
  title: 'OBEY YOUR MASTER · Bot de Discord & Consola Web',
  description: 'Audio multi-nodo NyxLink, moderación avanzada, tarjetas Canvas, economía y panel de control web sincronizado con Discord.',
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head>
        <link rel="stylesheet" href="/css/fonts.css" />
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
