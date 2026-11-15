'use client'

import { useEffect, useRef } from 'react'
import { Eye, Hash, RefreshCw, RotateCcw, Save, Send, UserPlus } from 'lucide-react'
import { useWelcome } from '../lib/use-welcome'
import { canPublish, sameConfig, type WelcomeConfig } from '../lib/welcome-state'

export function WelcomeEditor({
  guildId,
  csrfToken,
  verify,
  onEditingChange,
}: {
  guildId: string
  csrfToken: string
  verify: () => void
  onEditingChange: (dirty: boolean, pending: boolean) => void
}) {
  const editor = useWelcome(guildId, csrfToken)
  const { source, form, local, channels, operation, invalid } = editor
  const statusRef = useRef<HTMLParagraphElement>(null)
  const channelRef = useRef<HTMLSelectElement>(null)
  const messageRef = useRef<HTMLTextAreaElement>(null)

  const t = (key: string, values: Record<string, string | number> = {}) =>
    (
      form?.messages[key] ||
      (
        {
          loading: 'Cargando configuración…',
          reading: 'Leyendo la configuración actual…',
          unknownResult: 'No pude confirmar el resultado. Vuelve a cargar la configuración.',
          accessUnavailable: 'Tu acceso a esta configuración ya no está disponible.',
        } as Record<string, string>
      )[key] ||
      'No pude completar la operación.'
    ).replace(/\{([a-zA-Z]+)\}/g, (token, name: string) => (Object.hasOwn(values, name) ? String(values[name]) : token))

  useEffect(() => {
    onEditingChange(editor.dirty, operation === 'saving' || operation === 'publishing')
  }, [editor.dirty, operation, onEditingChange])

  useEffect(() => () => onEditingChange(false, false), [onEditingChange])

  useEffect(() => {
    if (invalid.includes('channelId')) channelRef.current?.focus()
    else if (invalid.includes('message')) messageRef.current?.focus()
    else if (editor.error) statusRef.current?.focus()
  }, [invalid, editor.error])

  const channelName = (id: string | null) =>
    id ? `#${channels.find(channel => channel.id === id)?.name || t('inaccessibleChannel')}` : t('disabledDelivery')
  const describe = (key: keyof WelcomeConfig, config: WelcomeConfig) =>
    key === 'channelId' ? channelName(config.channelId) : config.message || t('emptyValue')
  const missingChannel = !!local.channelId && !channels.some(channel => channel.id === local.channelId)
  const outdatedDraft = !!source?.draft && source.draft.baseRevision !== source.published.revision

  return (
    <section className="panel-card" lang={form?.locale || 'es'} aria-labelledby="welcome-title" aria-busy={!!operation} style={{ display: 'grid', gap: 18 }}>
      <header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
        <div>
          <h2 id="welcome-title" style={{ margin: 0, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <UserPlus size={18} style={{ color: 'var(--signal)' }} />
            {form?.messages.title || 'Bienvenida'}
          </h2>
          <p style={{ margin: '4px 0 0', color: 'var(--muted)', fontSize: 13.5 }}>
            {form?.messages.description || 'Prepara el mensaje de entrada y revisa los cambios antes de publicarlos.'}
          </p>
        </div>
        <button
          type="button"
          className="secondary"
          style={{ minHeight: 38, display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 13 }}
          disabled={!!operation}
          onClick={editor.denied ? verify : editor.refresh}
        >
          <RefreshCw size={14} />
          {editor.denied ? form?.messages.reverify || 'Volver a verificar' : form?.messages.refresh || 'Recargar'}
        </button>
      </header>

      <p
        className={`studio-banner ${editor.error ? 'studio-banner-error' : ''}`}
        role={editor.error ? 'alert' : 'status'}
        tabIndex={-1}
        ref={statusRef}
        style={{ margin: 0, fontSize: 13 }}
      >
        {t(operation || editor.status)}
      </p>

      {!source && !editor.error ? (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 14 }}>
          <div className="obey-skeleton" style={{ height: 260 }} />
          <div className="obey-skeleton" style={{ height: 260 }} />
        </div>
      ) : null}

      {source && form && (
        <div style={{ display: 'grid', gap: 18 }}>
          <div className="welcome-grid">
            {/* Editor Card */}
            <div style={{ padding: 18, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 14 }}>
              <form
                onSubmit={event => {
                  event.preventDefault()
                  void editor.save()
                }}
              >
                <fieldset disabled={!!operation || editor.denied} style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 14 }}>
                  <legend style={{ fontWeight: 700, fontSize: 15, marginBottom: 4 }}>{t('draft')}</legend>

                  <div style={{ display: 'grid', gap: 6 }}>
                    <label htmlFor="welcome-channel" style={{ fontSize: 13, fontWeight: 600 }}>
                      {form.channel.label}
                    </label>
                    <select
                      id="welcome-channel"
                      ref={channelRef}
                      className="obey-field-select"
                      value={local.channelId || ''}
                      onChange={event => editor.edit({ channelId: event.target.value || null })}
                      aria-invalid={invalid.includes('channelId')}
                      aria-describedby={`welcome-channel-help${invalid.includes('channelId') ? ' welcome-channel-error' : ''}`}
                    >
                      <option value="">{t('disableOption')}</option>
                      {missingChannel && (
                        <option value={local.channelId!} disabled>
                          {t('inaccessibleChannel')}
                        </option>
                      )}
                      {channels.map(channel => (
                        <option value={channel.id} key={channel.id}>
                          #{channel.name}
                        </option>
                      ))}
                    </select>
                    <p className="field-help" id="welcome-channel-help" style={{ margin: 0 }}>
                      {form.channel.help}
                    </p>
                    {invalid.includes('channelId') && (
                      <p className="field-error" id="welcome-channel-error" style={{ margin: 0 }}>
                        {t('invalidChannel')}
                      </p>
                    )}
                    {!channels.length && <p className="field-help">{t('noChannels')}</p>}
                  </div>

                  <div style={{ display: 'grid', gap: 6 }}>
                    <label htmlFor="welcome-message" style={{ fontSize: 13, fontWeight: 600 }}>
                      {form.message.label}
                    </label>
                    <textarea
                      id="welcome-message"
                      ref={messageRef}
                      className="obey-field-textarea"
                      value={local.message}
                      maxLength={form.message.maxLength}
                      rows={5}
                      onChange={event => editor.edit({ message: event.target.value })}
                      aria-invalid={invalid.includes('message')}
                      aria-describedby={`welcome-message-help welcome-count${invalid.includes('message') ? ' welcome-message-error' : ''}`}
                    />
                    <div className="message-help" style={{ marginTop: 2 }}>
                      <p className="field-help" id="welcome-message-help" style={{ margin: 0 }}>
                        {form.message.help}
                      </p>
                      <span id="welcome-count" className="obey-mono" style={{ fontSize: 12 }}>
                        {local.message.length}/{form.message.maxLength}
                      </span>
                    </div>
                    {invalid.includes('message') && (
                      <p className="field-error" id="welcome-message-error" style={{ margin: 0 }}>
                        {t('invalidMessage')}
                      </p>
                    )}
                  </div>

                  <p style={{ margin: 0, fontSize: 12.5, color: outdatedDraft || editor.dirty ? 'var(--warning)' : 'var(--muted)' }}>
                    {outdatedDraft
                      ? t('conflictDescription')
                      : editor.dirty
                        ? t('localChanges')
                        : source.draft
                          ? t('savedDraft', { revision: source.draft.revision })
                          : t('prepareDraft')}
                  </p>

                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button className="primary" type="submit" style={{ minHeight: 38, fontSize: 13 }} disabled={editor.blocked || (!editor.dirty && !outdatedDraft)}>
                      <Save size={14} style={{ marginRight: 6 }} />
                      {t('saveButton')}
                    </button>
                    <button className="secondary" type="button" style={{ minHeight: 38, fontSize: 13 }} disabled={editor.blocked} onClick={editor.showPreview}>
                      <Eye size={14} style={{ marginRight: 6 }} />
                      {t('previewButton')}
                    </button>
                    <button className="text-button" type="button" style={{ minHeight: 38, fontSize: 13, paddingInline: 10 }} disabled={!editor.dirty} onClick={editor.discard}>
                      <RotateCcw size={13} style={{ marginRight: 5 }} />
                      {t('discardButton')}
                    </button>
                  </div>
                </fieldset>
              </form>

              {editor.blocked && (
                <div className="studio-banner studio-banner-error" role="alert">
                  {t('unknownResult')}
                </div>
              )}

              {editor.preview !== null && (
                <section aria-labelledby="welcome-preview-title" style={{ borderTop: '1px solid var(--border)', paddingTop: 14, display: 'grid', gap: 8 }}>
                  <h3 id="welcome-preview-title" style={{ margin: 0, fontSize: 14 }}>
                    {t('previewTitle')}
                  </h3>
                  <div className="studio-discord-bubble">
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                      <strong style={{ fontSize: 13.5, color: '#fff' }}>OBEY YOUR MASTER</strong>
                      <span style={{ padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: 'var(--action)', color: '#fff' }}>
                        BOT
                      </span>
                    </div>
                    <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, color: 'var(--text)' }}>{editor.preview}</pre>
                  </div>
                </section>
              )}
            </div>

            {/* Published + Instant WYSIWYG Discord Preview */}
            <aside style={{ padding: 18, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 14, alignContent: 'start' }} aria-labelledby="welcome-published-title">
              <div style={{ display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <h3 style={{ margin: 0, fontSize: 15 }}>Vista previa en directo</h3>
                  <span className="obey-pill obey-pill-signal" style={{ padding: '3px 9px', fontSize: 11.5 }}>
                    <Hash size={12} /> {channelName(local.channelId)}
                  </span>
                </div>
                <div className="studio-discord-bubble">
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 6 }}>
                    <img src="/bot.png" alt="" width={20} height={20} style={{ borderRadius: 999 }} />
                    <strong style={{ fontSize: 13, color: '#fff' }}>OBEY YOUR MASTER</strong>
                    <span style={{ padding: '1px 6px', borderRadius: 4, fontSize: 10, fontWeight: 700, background: 'var(--action)', color: '#fff' }}>APP</span>
                  </div>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13.5, color: 'var(--text)' }}>
                    {(local.message || t('emptyMessage'))
                      .replace(/\{user\}/gi, '@NuevoMiembro')
                      .replace(/\{guild\}|\{server\}/gi, 'Tu Servidor')
                      .replace(/\{memberCount\}/gi, '128')}
                  </pre>
                </div>
              </div>

              <div style={{ borderTop: '1px solid var(--border)', paddingTop: 12, display: 'grid', gap: 8 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                  <h3 id="welcome-published-title" style={{ margin: 0, fontSize: 14.5 }}>
                    {t('published')}
                  </h3>
                  <span className="obey-pill obey-pill-ok" style={{ padding: '3px 9px', fontSize: 11.5 }}>
                    <Hash size={12} /> {channelName(source.published.config.channelId)}
                  </span>
                </div>
                <div className="studio-discord-bubble" style={{ borderLeftColor: 'var(--success)' }}>
                  <pre style={{ margin: 0, whiteSpace: 'pre-wrap', fontFamily: 'inherit', fontSize: 13, color: 'var(--text)' }}>
                    {source.published.config.message || t('emptyMessage')}
                  </pre>
                </div>
              </div>
              <p className="field-help" style={{ margin: 0 }}>
                {source.published.updatedAt
                  ? t('lastPublication', { date: new Date(source.published.updatedAt).toLocaleString(form.locale) })
                  : t('existingConfiguration')}
              </p>
              <p className="field-help" style={{ margin: 0, borderTop: '1px solid var(--border)', paddingTop: 10 }}>
                {t('scopeNote')}
              </p>
            </aside>
          </div>

          {/* Publish Review Bar */}
          <section style={{ padding: 18, borderRadius: 14, background: 'var(--surface)', border: '1px solid var(--border)', display: 'grid', gap: 12 }} aria-labelledby="welcome-review-title">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 12 }}>
              <div>
                <h3 id="welcome-review-title" style={{ margin: 0, fontSize: 15 }}>
                  {t('changesTitle')}
                </h3>
                <p className="field-help" style={{ margin: '3px 0 0' }}>
                  {editor.dirty ? t('localChanges') : source.draft ? t('savedDraft', { revision: source.draft.revision }) : t('noChanges')}
                </p>
              </div>
              <button
                className="primary"
                style={{ minHeight: 38, fontSize: 13.5, display: 'inline-flex', alignItems: 'center', gap: 6 }}
                disabled={!!operation || editor.blocked || !canPublish(source, local)}
                onClick={editor.publish}
              >
                <Send size={14} />
                {t('publishButton')}
              </button>
            </div>

            {!sameConfig(local, source.published.config) && (
              <dl className="welcome-diff" style={{ margin: 0 }}>
                {(['channelId', 'message'] as const)
                  .filter(key => local[key] !== source.published.config[key])
                  .map(key => (
                    <div key={key}>
                      <dt>{key === 'channelId' ? form.channel.label : form.message.label}</dt>
                      <dd>
                        <span>{t('publishedValue', { before: describe(key, source.published.config) })}</span>
                        <strong>{t('draftValue', { after: describe(key, local) })}</strong>
                      </dd>
                    </div>
                  ))}
              </dl>
            )}

            {source.draft && !sameConfig(local, source.draft.config) && (
              <p className="field-help" style={{ margin: 0 }}>
                {t('savedCurrentDraft', { channel: channelName(source.draft.config.channelId), message: source.draft.config.message })}
              </p>
            )}
          </section>
        </div>
      )}
    </section>
  )
}
