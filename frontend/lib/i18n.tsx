'use client'

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react'

export type WebLocale = 'es' | 'en'

type Dict = Record<string, string>

const ES: Dict = {
  'nav.home': 'Inicio',
  'nav.commands': 'Comandos',
  'nav.status': 'Estado',
  'nav.panel': 'Panel Web',
  'nav.openPanel': 'Panel',
  'nav.inviteDiscord': 'Añadir a Discord',
  'nav.support': 'Soporte',
  'nav.privacy': 'Privacidad',
  'nav.terms': 'Condiciones',
  'bot.online': 'En línea',
  'bot.booting': 'Iniciando',
  'bot.console': 'Consola Discord',
  'cmdk.placeholder': 'Buscar módulo, servidor o acción…',
  'cmdk.empty': 'Sin coincidencias para esa búsqueda.',
  'cmdk.open': 'Navegación rápida',
  'cmdk.servers': 'Servidores',
  'cmdk.views': 'Módulos del panel',
  'cmdk.actions': 'Acciones rápidas',
  'view.overview': 'Resumen',
  'view.stats': 'Estadísticas',
  'view.help': 'Comandos',
  'view.music': 'Estudio Musical',
  'view.library': 'Mi Biblioteca',
  'view.nodes': 'Nodos NyxLink',
  'view.configuration': 'Ajustes & AutoMod',
  'view.welcome': 'Bienvenida V6',
  'view.cards': 'Tarjetas Canvas',
  'view.builder': 'Server Builder',
  'cat.general': 'Control Center',
  'cat.music': 'OBEY Music',
  'cat.server': 'Personalización',
  'state.loading': 'Cargando información…',
  'state.retry': 'Volver a intentar',
  'state.refresh': 'Actualizar',
  'state.connected': 'Conectado',
  'state.offline': 'Sin conexión en tiempo real',
  'state.synced': 'Sincronizado',
  'state.save': 'Guardar cambios',
  'state.saving': 'Guardando…',
  'music.pause': 'Pausar',
  'music.resume': 'Reanudar',
  'music.skip': 'Siguiente',
  'music.prev': 'Anterior',
  'music.stop': 'Detener',
  'music.queue': 'Cola',
  'music.lyrics': 'Letra sincronizada',
  'music.search': 'Explorar y añadir',
  'music.filters': 'Filtros y audio',
  'music.like': 'Guardar en Me gusta',
  'music.liked': 'En Me gusta',
  'music.expand': 'Expandir',
  'music.idleTitle': 'Estudio en espera',
  'music.idleDesc': 'Busca canciones, álbumes o artistas en Spotify, Apple Music o YouTube Music.',
  'error.title': 'No pude abrir la vista',
  'error.desc': 'Ocurrió un error inesperado al cargar el panel. Tus ajustes en el servidor no se vieron afectados.',
  'error.backPanel': 'Volver al Panel',
  'error.backHome': 'Ir al inicio',
  'lang.label': 'Idioma web',
}

const EN: Dict = {
  'nav.home': 'Home',
  'nav.commands': 'Commands',
  'nav.status': 'Status',
  'nav.panel': 'Web Panel',
  'nav.openPanel': 'Panel',
  'nav.inviteDiscord': 'Add to Discord',
  'nav.support': 'Support',
  'nav.privacy': 'Privacy',
  'nav.terms': 'Terms',
  'bot.online': 'Online',
  'bot.booting': 'Starting',
  'bot.console': 'Discord Console',
  'cmdk.placeholder': 'Search module, server or quick action…',
  'cmdk.empty': 'No results for that query.',
  'cmdk.open': 'Quick jump',
  'cmdk.servers': 'Servers',
  'cmdk.views': 'Panel Modules',
  'cmdk.actions': 'Quick Actions',
  'view.overview': 'Overview',
  'view.stats': 'Analytics',
  'view.help': 'Commands',
  'view.music': 'Music Studio',
  'view.library': 'My Library',
  'view.nodes': 'NyxLink Nodes',
  'view.configuration': 'Settings & AutoMod',
  'view.welcome': 'Welcome V6',
  'view.cards': 'Canvas Cards',
  'view.builder': 'Server Builder',
  'cat.general': 'Control Center',
  'cat.music': 'OBEY Music',
  'cat.server': 'Customization',
  'state.loading': 'Loading data…',
  'state.retry': 'Try again',
  'state.refresh': 'Refresh',
  'state.connected': 'Connected',
  'state.offline': 'Realtime offline',
  'state.synced': 'Synced',
  'state.save': 'Save changes',
  'state.saving': 'Saving…',
  'music.pause': 'Pause',
  'music.resume': 'Resume',
  'music.skip': 'Next track',
  'music.prev': 'Previous',
  'music.stop': 'Stop',
  'music.queue': 'Queue',
  'music.lyrics': 'Synced Lyrics',
  'music.search': 'Explore & Add',
  'music.filters': 'Audio Filters',
  'music.like': 'Save to Liked',
  'music.liked': 'Liked',
  'music.expand': 'Expand',
  'music.idleTitle': 'Studio on standby',
  'music.idleDesc': 'Search tracks, albums or artists from Spotify, Apple Music or YouTube Music.',
  'error.title': 'Unable to open view',
  'error.desc': 'An unexpected error occurred while rendering this view. Your server configuration remains safe.',
  'error.backPanel': 'Back to Panel',
  'error.backHome': 'Go Home',
  'lang.label': 'Web language',
}

const DICTS: Record<WebLocale, Dict> = { es: ES, en: EN }

type I18nCtx = {
  locale: WebLocale
  setLocale: (next: WebLocale) => void
  t: (key: string, fallback?: string) => string
  formatNumber: (value: number) => string
  formatDateTime: (value: string | number | Date) => string
}

const Context = createContext<I18nCtx>({
  locale: 'es',
  setLocale: () => {},
  t: (key, fallback) => ES[key] || fallback || key,
  formatNumber: value => value.toLocaleString('es-ES'),
  formatDateTime: value => new Date(value).toLocaleString('es-ES'),
})

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<WebLocale>('es')

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('obey_web_locale')
      if (saved === 'es' || saved === 'en') {
        setLocaleState(saved)
        document.documentElement.lang = saved
      }
    } catch {}
  }, [])

  const setLocale = useCallback((next: WebLocale) => {
    setLocaleState(next)
    if (typeof document !== 'undefined') document.documentElement.lang = next
    try {
      window.localStorage.setItem('obey_web_locale', next)
    } catch {}
  }, [])

  const value = useMemo<I18nCtx>(() => ({
    locale,
    setLocale,
    t: (key, fallback) => DICTS[locale]?.[key] || ES[key] || fallback || key,
    formatNumber: n => (Number.isFinite(n) ? n.toLocaleString(locale === 'en' ? 'en-US' : 'es-ES') : '0'),
    formatDateTime: d => new Date(d).toLocaleString(locale === 'en' ? 'en-US' : 'es-ES'),
  }), [locale, setLocale])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useI18n() {
  return useContext(Context)
}
