import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import i18n from '../i18n'
import type { Role } from '../api/client'
import { ChatbotWidget } from './ChatbotWidget'

const OLLAMA_URL = 'http://127.0.0.1:11434/api/chat'

const realListing = {
  id: 100,
  title: 'Studio meublé proche campus – Sidi El Hani',
  city: 'Monastir',
  district: 'Sidi El Hani',
  genderRule: 'MIXED',
  status: 'PUBLISHED',
  photoUrl: '/api/v1/listings/100/photos/1',
  monthlyCostFromMillimes: 480000,
  places: [],
}

const LOCALE_COST_TEXT = '480 TND (480\u202f000 millimes)'

function defaultComposedAnswer(intent: string): string {
  if (intent === 'listings') return `Studio meublé proche campus – Sidi El Hani est à ${LOCALE_COST_TEXT} par mois.`
  if (intent === 'visit') return 'Ouvrez une annonce réelle puis /tenant/visits ; indiquez seulement une date et une heure.'
  if (intent === 'search') return 'Ouvrez /listings pour chercher un logement.'
  return 'Je peux vous aider avec la recherche, le compte ou les réservations.'
}

function mockApis(intent = 'general', ollamaStatus = 200, composedAnswer = defaultComposedAnswer(intent)) {
  const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = typeof input === 'string' ? input : input instanceof URL ? input.toString() : input.url
    if (url.startsWith('/api/v1/listings?')) {
      return new Response(JSON.stringify({ content: [realListing], page: 0, size: 3, totalElements: 1, totalPages: 1 }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    if (url === OLLAMA_URL) {
      if (ollamaStatus !== 200) {
        return new Response(JSON.stringify({ error: 'panne locale' }), {
          status: ollamaStatus,
          headers: { 'Content-Type': 'application/json' },
        })
      }
      const body = JSON.parse(String(init?.body)) as { format?: string; options?: { temperature?: number }; messages?: Array<{ role?: string; content?: string }> }
      const system = body.messages?.find((message) => message.role === 'system')?.content ?? ''
      const content = system.includes('FAITS VÉRIFIÉS') ? composedAnswer : JSON.stringify({ intent })
      return new Response(JSON.stringify({ message: { content }, done: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }
    throw new Error(`URL inattendue : ${url}`)
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

function loginAs(role: Role) {
  localStorage.setItem('logetd.session', JSON.stringify({
    accessToken: `${role.toLowerCase()}-access`,
    refreshToken: `${role.toLowerCase()}-refresh`,
    tokenType: 'Bearer',
    expiresIn: 900,
    user: { id: 7, phone: '+21600000000', email: `${role.toLowerCase()}@example.test`, fullName: 'Membre logEtd', role, status: 'ACTIVE' },
  }))
}

function renderWidget() {
  return render(<MemoryRouter initialEntries={['/']}><AuthProvider><ChatbotWidget /></AuthProvider></MemoryRouter>)
}

afterEach(async () => {
  cleanup()
  vi.restoreAllMocks()
  vi.clearAllMocks()
  vi.unstubAllGlobals()
  localStorage.clear()
  sessionStorage.clear()
  await i18n.changeLanguage('fr')
})

describe('assistant IA Ollama', () => {
  it('ouvre et referme le panneau avec un état accessible', async () => {
    mockApis()
    renderWidget()

    const toggle = screen.getByRole('button', { name: 'Ouvrir l’assistant IA' })
    expect(toggle).toHaveAttribute('aria-expanded', 'false')
    expect(toggle).toHaveAttribute('aria-controls', 'logetd-assistant-panel')
    expect(toggle.querySelector('svg')).toBeInTheDocument()
    expect(toggle.querySelector('svg path[d="M24 4 24 30 3 17Z"]')).toBeInTheDocument()
    expect(toggle.querySelector('svg path[d="M28 31 34 27 34 38 28 42Z"]')).toBeInTheDocument()
    expect(screen.getByText('Hey !')).toBeInTheDocument()
    expect(toggle).not.toHaveTextContent('✦')

    await userEvent.click(toggle)
    expect(screen.getByRole('dialog', { name: 'Assistant logEtd' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Fermer l’assistant IA' })).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByText(/Je peux vous orienter/)).toBeInTheDocument()
    expect(screen.queryByText('Hey !')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Fermer la conversation' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' })).toHaveAttribute('aria-expanded', 'false')
    expect(screen.getByText('Hey !')).toBeInTheDocument()
  })

  it('classe la question puis fait rédiger llama3.2 à partir des annonces réelles, sans Bearer', async () => {
    const fetchMock = mockApis('listings')
    renderWidget()

    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message à l’assistant' }), 'Quelles annonces à Monastir ?')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    expect(await screen.findByText(/Studio meublé proche campus/)).toBeInTheDocument()
    expect(screen.getByText((content, element) => element?.className === 'assistant-bubble assistant-bubble--assistant' && content.includes('480 TND'))).toBeInTheDocument()

    const ollamaCalls = fetchMock.mock.calls.filter(([input]) => String(input) === OLLAMA_URL)
    expect(ollamaCalls).toHaveLength(2)
    const classification = ollamaCalls.find(([, init]) => (JSON.parse(String(init?.body)) as { format?: string }).format === 'json')
    const composition = ollamaCalls.find(([, init]) => (JSON.parse(String(init?.body)) as { options?: { temperature?: number } }).options?.temperature === 0.25)
    expect(classification).toBeDefined()
    expect(composition).toBeDefined()

    const classificationBody = JSON.parse(String(classification?.[1]?.body)) as {
      model: string
      stream: boolean
      format?: string
      options: { temperature: number }
      messages: Array<{ role: string; content: string }>
    }
    expect(classificationBody.model).toBe('llama3.2')
    expect(classificationBody.stream).toBe(false)
    expect(classificationBody.format).toBe('json')
    expect(classificationBody.options.temperature).toBe(0)
    expect(classificationBody.messages[0]?.content).toContain('Choisis exactement une intention')
    expect(classificationBody.messages[0]?.content).not.toContain('Studio meublé')
    expect(classificationBody.messages.at(-1)).toEqual({ role: 'user', content: 'Quelles annonces à Monastir ?' })

    const compositionBody = JSON.parse(String(composition?.[1]?.body)) as {
      format?: string
      options: { temperature: number }
      messages: Array<{ role: string; content: string }>
    }
    expect(compositionBody.format).toBeUndefined()
    expect(compositionBody.options.temperature).toBe(0.25)
    expect(compositionBody.messages[0]?.content).toContain('FAITS VÉRIFIÉS')
    expect(compositionBody.messages[0]?.content).toContain('Studio meublé')
    expect(compositionBody.messages[0]?.content).toContain(LOCALE_COST_TEXT)

    for (const [, init] of ollamaCalls) expect(new Headers(init?.headers).get('Authorization')).toBeNull()
    const listingCall = fetchMock.mock.calls.find(([input]) => String(input).startsWith('/api/v1/listings?'))
    expect(new Headers(listingCall?.[1]?.headers).get('Authorization')).toBeNull()
  })

  it('propose seulement les actions ouvertes au visiteur public puis au locataire', async () => {
    mockApis()
    renderWidget()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    expect(screen.getByRole('link', { name: 'Rechercher un logement' })).toHaveAttribute('href', '/listings')
    expect(screen.getByRole('link', { name: 'Se connecter' })).toHaveAttribute('href', '/login')
    expect(screen.queryByRole('link', { name: 'Administration' })).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Fermer la conversation' }))
    cleanup()
    loginAs('TENANT')
    renderWidget()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    expect(screen.getByRole('link', { name: 'Mes réservations' })).toHaveAttribute('href', '/tenant/bookings')
    expect(screen.getByRole('link', { name: 'Planifier une visite' })).toHaveAttribute('href', '/tenant/visits/new')
    expect(screen.queryByRole('link', { name: 'Publier une annonce' })).not.toBeInTheDocument()
  })

  it('corrige une classification « search » et fait rédiger une visite sans champ inventé', async () => {
    mockApis('search', 200, 'Ouvrez /tenant/visits ; indiquez seulement une date et une heure.')
    loginAs('TENANT')
    renderWidget()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message à l’assistant' }), 'Comment demander une visite ?')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    const answer = await screen.findByText(/Ouvrez \/tenant\/visits/)
    expect(answer).toHaveTextContent('/tenant/visits')
    expect(answer).toHaveTextContent('date et une heure')
    expect(answer).not.toHaveTextContent('notification')
    expect(answer).not.toHaveTextContent('commentaire')
  })

  it('revient à la réponse sûre si le modèle invente une notification ou un champ', async () => {
    mockApis('general', 200, 'Vous recevrez une notification et pourrez laisser un commentaire avec une note.')
    renderWidget()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message à l’assistant' }), 'Bonjour')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    const answer = await screen.findByText(/Je peux vous orienter vers la recherche/)
    expect(answer).toHaveTextContent('/listings')
    expect(answer).not.toHaveTextContent('notification')
    expect(answer).not.toHaveTextContent('commentaire')
  })

  it('affiche une erreur traduite si Ollama ne répond pas', async () => {
    mockApis('general', 500)
    renderWidget()
    await userEvent.click(screen.getByRole('button', { name: 'Ouvrir l’assistant IA' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message à l’assistant' }), 'Bonjour')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Impossible de joindre Ollama')
    await waitFor(() => expect(screen.queryByRole('status')).not.toBeInTheDocument())
  })

  it('affiche le widget et une réponse générée en arabe avec les actions traduites', async () => {
    mockApis('search', 200, 'افتح /listings للبحث عن مسكن.')
    await i18n.changeLanguage('ar')
    renderWidget()

    await userEvent.click(screen.getByRole('button', { name: 'فتح المساعد الذكي' }))
    expect(screen.getByRole('dialog', { name: 'مساعد logEtd' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'البحث عن مسكن' })).toHaveAttribute('href', '/listings')
    expect(screen.getByRole('textbox', { name: 'رسالتك إلى المساعد' })).toBeInTheDocument()

    await userEvent.type(screen.getByRole('textbox', { name: 'رسالتك إلى المساعد' }), 'كيف أبحث عن مسكن؟')
    await userEvent.click(screen.getByRole('button', { name: 'إرسال' }))
    expect(await screen.findByText(/افتح \/listings للبحث عن مسكن/)).toBeInTheDocument()
  })
})
