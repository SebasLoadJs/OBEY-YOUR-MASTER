'use client'

import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'
import { I18nProvider } from '../lib/i18n'

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <I18nProvider>
      <MotionConfig reducedMotion="user">
        {children}
        <Toaster
          theme="dark"
          position="bottom-right"
          richColors
          closeButton
          toastOptions={{
            style: {
              background: '#0e1222',
              border: '1px solid rgba(59,130,246,0.28)',
              color: '#f5f7ff',
              boxShadow: '0 20px 48px rgba(4,6,14,0.65)',
            },
          }}
        />
      </MotionConfig>
    </I18nProvider>
  )
}
