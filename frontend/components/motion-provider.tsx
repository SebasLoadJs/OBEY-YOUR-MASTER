'use client'

import { MotionConfig } from 'framer-motion'
import { Toaster } from 'sonner'

export function MotionProvider({ children }: { children: React.ReactNode }) {
  return (
    <MotionConfig reducedMotion="user">
      {children}
      <Toaster
        theme="dark"
        position="bottom-right"
        richColors
        closeButton
        toastOptions={{
          style: {
            background: '#131620',
            border: '1px solid rgba(255,255,255,0.14)',
            color: '#f3f5f8',
            boxShadow: '0 18px 48px rgba(0,0,0,0.48)',
          },
        }}
      />
    </MotionConfig>
  )
}
