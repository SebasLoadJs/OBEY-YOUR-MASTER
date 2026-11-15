'use client'

import Link from 'next/link'
import { RefreshCw, ArrowLeft } from 'lucide-react'
import { useI18n } from '../lib/i18n'

export default function ErrorPage({ reset }: { reset: () => void }) {
  const { t } = useI18n()
  return (
    <main className="center-state">
      <div className="ph-error-card">
        <img src="/wild-joker.png" alt="OBEY" width={54} height={54} style={{ borderRadius: 14, border: '1px solid var(--border-gold)' }} />
        <h1>{t('error.title')}</h1>
        <p>{t('error.desc')}</p>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center' }}>
          <button type="button" onClick={reset} className="ph-btn ph-btn-primary ph-btn-md">
            <RefreshCw size={14} aria-hidden="true" />
            {t('state.retry')}
          </button>
          <a href="/panel/" className="ph-btn ph-btn-secondary ph-btn-md">
            <ArrowLeft size={14} aria-hidden="true" />
            {t('error.backPanel')}
          </a>
          <Link href="/" className="ph-btn ph-btn-ghost ph-btn-md">
            {t('error.backHome')}
          </Link>
        </div>
      </div>
    </main>
  )
}
