import type { Metadata } from 'next'
import './globals.css'
import { MotionProvider } from '../components/motion-provider'

export const metadata: Metadata = {
  title: 'OBEY YOUR MASTER · Bot de Discord & Panel Web',
  description:
    'Audio multi-nodo Hi-Fi, moderación en tiempo real, tarjetas Canvas personalizadas y arquitectura de servidores para Discord.',
  icons: {
    icon: '/wild-joker.png',
    shortcut: '/wild-joker.png',
    apple: '/wild-joker.png',
  },
}

export default function Layout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="es">
      <head>
        <link rel="icon" href="/wild-joker.png" type="image/png" />
        <link rel="stylesheet" href="/css/fonts.css" />
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  )
}
