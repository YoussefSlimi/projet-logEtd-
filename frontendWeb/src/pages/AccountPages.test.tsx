import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { AccountPage } from './AccountPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); localStorage.clear(); sessionStorage.clear() })

function seedTenant() {
  localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'tenant-access', refreshToken: 'tenant-refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }))
}

const listing = {
  id: 10,
  title: 'Studio campus Monastir',
  city: 'Monastir',
  district: 'Sidi El Hani',
  genderRule: 'MIXED',
  status: 'PUBLISHED',
  photoUrl: '/api/v1/listings/10/photos/7',
  monthlyCostFromMillimes: 415000,
  places: [],
}

const savedSearch = {
  id: 1,
  name: 'Studio Monastir',
  criteria: { city: 'Monastir', district: 'Sidi El Hani', budgetMax: '450000' },
  createdAt: '2026-11-29T10:00:00Z',
  newListingCount: 1,
}

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

function renderAccount() {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(
    <MemoryRouter initialEntries={['/account']}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider>
          <AccountPage/>
        </AuthProvider>
      </QueryClientProvider>
    </MemoryRouter>,
  )
}

describe('Compte — favoris et recherches sauvegardées', () => {
  it('affiche les favoris et les recherches renvoyés par l’API avec le Bearer', async () => {
    seedTenant()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url === '/api/v1/me/favorites') return json([{ id: 3, listingId: 10, createdAt: '2026-11-29T10:00:00Z', listing }])
      if (url === '/api/v1/me/saved-searches') return json([savedSearch])
      if (url.includes('/photos/7')) return new Response(new Blob(['octets'], { type: 'image/jpeg' }), { status: 200 })
      return json([])
    })
    renderAccount()

    expect(await screen.findByRole('link', { name: 'Studio campus Monastir' })).toBeInTheDocument()
    expect(screen.getByText('1 nouveau bien')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Voir les résultats' })).toHaveAttribute('href', '/listings?city=Monastir&district=Sidi+El+Hani&budgetMax=450000&page=0&size=20')
    const accountCalls = fetchMock.mock.calls.filter(([input]) => String(input).startsWith('/api/v1/me/'))
    expect(accountCalls.length).toBeGreaterThan(0)
    expect(accountCalls.every(([, init]) => new Headers(init?.headers).get('Authorization') === 'Bearer tenant-access')).toBe(true)
  })

  it('charge les nouveaux biens seulement à la demande et permet de supprimer une recherche', async () => {
    seedTenant()
    let favoriteStillPresent = true
    let searchStillPresent = true
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url === '/api/v1/me/favorites') return json(favoriteStillPresent ? [{ id: 3, listingId: 10, createdAt: '2026-11-29T10:00:00Z', listing }] : [])
      if (url === '/api/v1/me/saved-searches') return json(searchStillPresent ? [savedSearch] : [])
      if (url === '/api/v1/me/saved-searches/1/new-listings') return json([listing])
      if (url.includes('/photos/7')) return new Response(new Blob(['octets'], { type: 'image/jpeg' }), { status: 200 })
      if (init?.method === 'DELETE') return new Response(null, { status: 204 })
      return json([])
    })
    renderAccount()

    expect(await screen.findByText('1 nouveau bien')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/new-listings'))).toBe(false)

    await userEvent.click(screen.getByRole('button', { name: 'Voir les nouveaux biens' }))
    const newArea = await waitFor(() => document.querySelector('.account-new-listings') as HTMLElement)
    expect(await within(newArea).findByRole('link', { name: 'Voir l’annonce' })).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/new-listings'))).toBe(true)

    const card = screen.getByRole('heading', { name: 'Studio Monastir' }).closest('.account-search-card') as HTMLElement
    searchStillPresent = false
    await userEvent.click(within(card).getByRole('button', { name: 'Supprimer cette recherche' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([input, init]) => String(input) === '/api/v1/me/saved-searches/1' && init?.method === 'DELETE')).toBe(true))
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Studio Monastir' })).not.toBeInTheDocument())
  })

  it('affiche un état vide quand le compte ne contient aucun favori ni recherche', async () => {
    seedTenant()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => String(input).endsWith('/photos/7') ? new Response(new Blob([]), { status: 200 }) : json([]))
    renderAccount()
    expect(await screen.findByText('Aucune annonce sauvegardée pour le moment.')).toBeInTheDocument()
    expect(screen.getByText('Aucune recherche sauvegardée pour le moment.')).toBeInTheDocument()
  })
})
