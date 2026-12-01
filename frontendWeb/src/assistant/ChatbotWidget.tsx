import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuth } from '../auth/AuthContext'
import type { ChatTurn } from './ollama'
import { classifyQuestion, composeAnswer, loadListingContext, type AssistantRole, type Translate } from './siteContext'

const PANEL_ID = 'logetd-assistant-panel'

/** Maison isométrique en facettes : elle change de palette avec le thème inversé du widget. */
function HouseIcon() {
  return (
    <svg viewBox="0 0 48 48" fill="none" focusable="false">
      <ellipse cx="24" cy="44" rx="17" ry="3" fill="var(--assistant-shadow)" opacity="0.35" />
      <path d="M24 4 24 30 3 17Z" fill="var(--house-roof-left)" />
      <path d="M24 4 45 17 24 30Z" fill="var(--house-roof-right)" />
      <path d="M3 17 24 30 45 17 45 20 24 33 3 20Z" fill="var(--house-roof-edge)" />
      <path d="M4 20 24 33 24 43 4 30Z" fill="var(--house-wall-left)" />
      <path d="M44 20 24 33 24 43 44 30Z" fill="var(--house-wall-right)" />
      <path d="M34 8 39 11 39 19 34 16Z" fill="var(--house-chimney)" />
      <path d="M34 8 39 11 36 13 31 10Z" fill="var(--house-roof-left)" />
      <path d="M8 24 15 28 15 33 8 29Z" fill="var(--house-window)" />
      <path d="M11.5 26 11.5 31" stroke="var(--house-window-line)" strokeWidth="1" />
      <path d="M28 31 34 27 34 38 28 42Z" fill="var(--house-door)" />
      <circle cx="32" cy="34" r="1" fill="var(--house-window-line)" />
      <path d="M24 4 24 30" stroke="var(--house-highlight)" strokeOpacity="0.6" strokeWidth="0.8" />
    </svg>
  )
}

type QuickAction = { to: string; labelKey: string }

const QUICK_ACTIONS: Record<AssistantRole, QuickAction[]> = {
  PUBLIC: [
    { to: '/listings', labelKey: 'chatActionSearch' },
    { to: '/login', labelKey: 'chatActionLogin' },
    { to: '/register', labelKey: 'chatActionRegister' },
  ],
  TENANT: [
    { to: '/tenant/bookings', labelKey: 'chatActionBookings' },
    { to: '/tenant/bookings/new', labelKey: 'chatActionNewBooking' },
    { to: '/tenant/visits', labelKey: 'chatActionVisits' },
    { to: '/tenant/visits/new', labelKey: 'chatActionNewVisit' },
    { to: '/account', labelKey: 'chatActionAccount' },
  ],
  OWNER: [
    { to: '/owner/listings', labelKey: 'chatActionMyListings' },
    { to: '/owner/listings/new', labelKey: 'chatActionNewListing' },
    { to: '/owner/bookings', labelKey: 'chatActionOwnerBookings' },
    { to: '/owner/visits', labelKey: 'chatActionOwnerVisits' },
    { to: '/account', labelKey: 'chatActionAccount' },
  ],
  ADMIN: [
    { to: '/admin', labelKey: 'chatActionAdmin' },
    { to: '/admin/queue', labelKey: 'chatActionQueue' },
    { to: '/admin/audit', labelKey: 'chatActionAudit' },
  ],
}

export function ChatbotWidget() {
  const { t, i18n } = useTranslation()
  const { user } = useAuth()
  const [open, setOpen] = useState(false)
  const [input, setInput] = useState('')
  const [messages, setMessages] = useState<ChatTurn[]>([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)
  const toggleRef = useRef<HTMLButtonElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const endRef = useRef<HTMLDivElement>(null)

  const role: AssistantRole = user?.role ?? 'PUBLIC'
  const language = i18n.language === 'ar' ? 'ar' : 'fr'
  const quickActions = useMemo(() => QUICK_ACTIONS[role], [role])
  const toggleLabel = open ? t('chatClose') : t('chatOpen')

  const close = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setOpen(false)
    setBusy(false)
    toggleRef.current?.focus()
  }, [])

  useEffect(() => () => { abortRef.current?.abort() }, [])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  useEffect(() => {
    if (open) endRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [messages, busy, error, open])

  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') close() }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [close, open])

  const send = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const question = input.trim()
    if (!question || busy) return

    const history = messages
    setInput('')
    setError(null)
    setMessages((current) => [...current, { role: 'user', content: question }])
    setBusy(true)

    const controller = new AbortController()
    abortRef.current = controller
    try {
      const listings = await loadListingContext(question)
      const intent = await classifyQuestion({ question, history, language, role, signal: controller.signal })
      const answer = await composeAnswer({
        question,
        intent,
        listings,
        role,
        language,
        history,
        t: t as unknown as Translate,
        signal: controller.signal,
      })
      if (!controller.signal.aborted) setMessages((current) => [...current, { role: 'assistant', content: answer }])
    } catch {
      if (!controller.signal.aborted) setError(t('chatError'))
    } finally {
      if (abortRef.current === controller) abortRef.current = null
      if (!controller.signal.aborted) setBusy(false)
    }
  }

  return (
    <div className="assistant-root">
      {open && (
        <section
          className="assistant-panel"
          id={PANEL_ID}
          role="dialog"
          aria-modal="false"
          aria-label={t('chatTitle')}
        >
          <header className="assistant-header">
            <div className="assistant-heading">
              <span className="assistant-header-icon" aria-hidden="true"><HouseIcon /></span>
              <div>
                <h2 className="assistant-title">{t('chatTitle')}</h2>
                <p className="assistant-subtitle">{t('chatSubtitle')}</p>
              </div>
            </div>
            <button className="assistant-close" type="button" onClick={close} aria-label={t('chatClosePanel')}>
              <span aria-hidden="true">×</span>
            </button>
          </header>

          <div className="assistant-messages" role="log" aria-live="polite" aria-label={t('chatMessagesLabel')}>
            {messages.length === 0 && <p className="assistant-bubble assistant-bubble--assistant">{t('chatGreeting')}</p>}
            {messages.map((message, index) => (
              <p
                key={`${message.role}-${index}`}
                className={`assistant-bubble assistant-bubble--${message.role}`}
              >
                {message.content}
              </p>
            ))}
            {busy && <p className="assistant-status" role="status">{t('chatThinking')}</p>}
            {error && <p className="assistant-error" role="alert">{error}</p>}
            <div ref={endRef} />
          </div>

          <nav className="assistant-actions" aria-label={t('chatActionsLabel')}>
            {quickActions.map((action) => (
              <Link key={action.to} className="assistant-action" to={action.to} onClick={close}>
                {t(action.labelKey)}
              </Link>
            ))}
          </nav>

          <form className="assistant-form" onSubmit={(event) => void send(event)}>
            <label className="visually-hidden" htmlFor="logetd-assistant-input">{t('chatInputLabel')}</label>
            <input
              id="logetd-assistant-input"
              ref={inputRef}
              className="assistant-input"
              type="text"
              autoComplete="off"
              value={input}
              onChange={(event) => setInput(event.target.value)}
              placeholder={t('chatPlaceholder')}
              disabled={busy}
            />
            <button className="assistant-send" type="submit" disabled={busy || !input.trim()}>
              {t('chatSend')}
            </button>
          </form>
          <p className="assistant-footnote">{t('chatPoweredBy')}</p>
        </section>
      )}

      <button
        ref={toggleRef}
        className="assistant-toggle"
        type="button"
        aria-expanded={open}
        aria-controls={PANEL_ID}
        aria-label={toggleLabel}
        onClick={() => { if (open) close(); else { setError(null); setOpen(true) } }}
      >
        {!open && <span className="assistant-toggle-greeting" aria-hidden="true">Hey !</span>}
        <span className="assistant-toggle-icon" aria-hidden="true"><HouseIcon /></span>
      </button>
    </div>
  )
}
