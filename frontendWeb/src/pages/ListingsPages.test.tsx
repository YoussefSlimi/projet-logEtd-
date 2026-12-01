import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as L from 'leaflet'
import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { ListingsPage, ListingDetailPage } from './ListingsPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); localStorage.clear(); sessionStorage.clear() })

function seedTenant() {
  localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'tenant-access', refreshToken: 'tenant-refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 4, phone: '+21600000000', email: 'tenant@example.test', fullName: 'Etudiant', role: 'TENANT', status: 'ACTIVE' } }))
}

function LocationProbe() {
  const location = useLocation()
  return <output data-testid="location">{`${location.pathname}${location.search}`}</output>
}

function renderRoute(path: string, page: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><AuthProvider><LocationProbe/><Routes><Route path="/listings" element={page}/><Route path="/listings/:id" element={page}/></Routes></AuthProvider></QueryClientProvider></MemoryRouter>)
}

const photoUrl = '/api/v1/listings/10/photos/7'
const summary = { id: 10, title: 'Studio campus Monastir', city: 'Monastir', district: 'Sidi El Hani', genderRule: 'MIXED', status: 'PUBLISHED', photoUrl, monthlyCostFromMillimes: 415000, places: [{ id: 10, label: 'Chambre A', monthlyRentMillimes: 350000, chargesMillimes: 50000, estimationsMillimes: 15000, realMonthlyCostMillimes: 415000 }] }
const mapPoint = { id: 10, title: 'Studio campus Monastir', latitude: 35.786, longitude: 10.812, city: 'Monastir', district: 'Sidi El Hani', photoUrl, monthlyCostFromMillimes: 415000 }
const detail = { id: 10, title: 'Studio campus Monastir', description: 'Chambre proche campus, calme et meublée.', city: 'Monastir', district: 'Sidi El Hani', exactAddress: null, latitude: 35.786, longitude: 10.812, genderRule: 'MIXED', status: 'PUBLISHED', monthlyCostFromMillimes: 415000, furnished: true, chargesIncluded: false, internetIncluded: true, photoUrl, photos: [{ id: 7, url: photoUrl, exterior: true, sortOrder: 0 }], places: summary.places }
const detailWithoutCoordinates = { ...detail, latitude: null, longitude: null }

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
const blobResponse = () => new Response(new Blob(['octets'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })

function listingFetch(input: RequestInfo | URL, photos: unknown[] = detail.photos, points: unknown[] = [mapPoint]) {
  const url = String(input)
  if (url.includes('/listings/map?')) return jsonResponse(points)
  if (url.includes('/listings/10/photos/')) return blobResponse()
  if (/\/listings\/10\/photos(?:$|\?)/.test(url)) return jsonResponse(photos)
  if (url.includes('/listings/10')) return jsonResponse(detail)
  if (url.includes('/listings?')) return jsonResponse({ content: [summary], page: 0, size: 20, totalElements: 1, totalPages: 1 })
  return jsonResponse({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
}

function mockListingApi(photos: unknown[] = detail.photos, points: unknown[] = [mapPoint]) {
  return vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => listingFetch(input, photos, points))
}

function mapInstance() {
  return vi.mocked(L.map).mock.results.at(-1)?.value as unknown as { emit: (event: string, ...args: unknown[]) => void }
}

function markerFor(latitude: number) {
  return vi.mocked(L.marker).mock.results.map((result) => result.value as unknown as { latlng: [number, number]; emit: (event: string) => void }).find((marker) => marker.latlng[0] === latitude)
}

async function visibleMap() {
  return screen.findByRole('application', { name: 'Carte des logements correspondant à la recherche' })
}

describe('ARR-04 listing photos', () => {
  it('loads published listings and their protected thumbnail', async () => {
    seedTenant()
    const fetchMock = mockListingApi()
    renderRoute('/listings', <ListingsPage/>)
    expect(await screen.findByRole('link', { name: 'Studio campus Monastir' })).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/api/v1/listings?city=Monastir&page=0&size=20')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(await screen.findByAltText('Vignette de l’annonce Studio campus Monastir')).toHaveAttribute('src', 'blob:photo-test')
    const photoCall = fetchMock.mock.calls.find(([photo]) => String(photo) === photoUrl)
    expect(new Headers(photoCall?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
  })

  it('puts applied filters in the URL and sends them to the API', async () => {
    seedTenant()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/listings/map?')) return jsonResponse([])
      return jsonResponse({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 })
    })
    renderRoute('/listings?city=Monastir&page=0&size=20', <ListingsPage/>)
    await screen.findByText('Aucune annonce ne correspond à ces filtres.')
    expect(screen.queryByLabelText('Quartier')).not.toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    await userEvent.type(screen.getByLabelText('Quartier'), 'Sidi El Hani')
    await userEvent.type(screen.getByLabelText('Loyer maximum en millimes'), '450000')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => String(input).includes('district=Sidi+El+Hani'))).toBe(true))
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('budgetMax=450000'))).toBe(true)
    expect(screen.getByTestId('location')).toHaveTextContent('district=Sidi+El+Hani')
  })

  it('shows the API detail with its real protected photo and without a stand-in', async () => {
    seedTenant()
    mockListingApi()
    renderRoute('/listings/10?city=Monastir&page=0&size=20', <ListingDetailPage/>)
    expect(await screen.findByRole('heading', { name: 'Studio campus Monastir', level: 1 })).toBeInTheDocument()
    expect(screen.getByText('L’adresse exacte n’est pas affichée ici.')).toBeInTheDocument()
    expect(document.querySelector('.place-total dd')).toHaveTextContent(/415[\s\u00a0\u202f]000 millimes/)
    expect(await screen.findByAltText('Photo 1 de l’annonce Studio campus Monastir')).toHaveAttribute('src', 'blob:photo-test')
    expect(screen.getByText('Photos de l’annonce · 1')).toBeInTheDocument()
    expect(screen.queryByText(/illustrative et sans lien avec cette annonce/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/Wikimedia Commons/i)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Demander cette place' })).toHaveAttribute('href', '/tenant/bookings/new?placeId=10&listingId=10')
    expect(screen.getByRole('link', { name: 'Proposer une visite' })).toHaveAttribute('href', '/tenant/visits/new?listingId=10')
  })

  it('states honestly when an announcement has no photo', async () => {
    seedTenant()
    mockListingApi([])
    renderRoute('/listings/10?city=Monastir&page=0&size=20', <ListingDetailPage/>)
    expect(await screen.findByText('Aucune photo fournie pour cette annonce.')).toBeInTheDocument()
  })

  it('reports a photo-list failure without inventing another picture', async () => {
    seedTenant()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/listings/map?')) return jsonResponse([])
      if (/\/listings\/10\/photos(?:$|\?)/.test(url)) return jsonResponse({ code: 'PHOTO_NOT_FOUND', message: 'Introuvable' }, 404)
      if (url.includes('/listings/10')) return jsonResponse(detail)
      return jsonResponse([])
    })
    renderRoute('/listings/10?city=Monastir&page=0&size=20', <ListingDetailPage/>)
    expect(await screen.findByRole('alert')).toHaveTextContent('Les photos de cette annonce ne peuvent pas être chargées.')
    expect(screen.queryByAltText('Photo 1 de l’annonce Studio campus Monastir')).not.toBeInTheDocument()
  })
})

describe('CARTE — recherche couplée', () => {
  it('affiche la liste et la carte ensemble avec les mêmes critères, sans bouton pour ouvrir la carte', async () => {
    seedTenant()
    const fetchMock = mockListingApi()
    renderRoute('/listings?city=Monastir&district=Sidi&budgetMax=600000&page=0&size=20', <ListingsPage/>)
    await screen.findByRole('link', { name: 'Studio campus Monastir' })
    await visibleMap()
    expect(screen.queryByRole('button', { name: 'Explorer sur la carte' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Masquer la carte' })).not.toBeInTheDocument()

    const mapCall = fetchMock.mock.calls.find(([input]) => String(input).includes('/api/v1/listings/map'))
    const listCall = fetchMock.mock.calls.find(([input]) => String(input).includes('/api/v1/listings?'))
    expect(mapCall).toBeDefined()
    expect(listCall).toBeDefined()
    for (const key of ['city=Monastir', 'district=Sidi', 'budgetMax=600000']) {
      expect(String(mapCall?.[0])).toContain(key)
      expect(String(listCall?.[0])).toContain(key)
    }
    expect(new Headers(mapCall?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(fetchMock.mock.calls.every(([input]) => !String(input).includes('tile.openstreetmap.org'))).toBe(true)
    await waitFor(() => expect(L.marker).toHaveBeenCalledWith([35.786, 10.812], expect.objectContaining({ keyboard: true })))
    expect(L.tileLayer).toHaveBeenCalledWith(expect.stringContaining('tile.openstreetmap.org'), expect.objectContaining({ attribution: expect.stringContaining('OpenStreetMap') }))
    const tileOptions = vi.mocked(L.tileLayer).mock.calls[0][1] as Record<string, unknown>
    expect(tileOptions).not.toHaveProperty('headers')
  })

  it('met à jour la liste et la carte quand un filtre est appliqué', async () => {
    seedTenant()
    const fetchMock = mockListingApi()
    renderRoute('/listings?city=Monastir&page=0&size=20', <ListingsPage/>)
    await visibleMap()
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))
    await userEvent.type(screen.getByLabelText('Quartier'), 'Sidi El Hani')
    await userEvent.click(screen.getByRole('button', { name: 'Rechercher' }))

    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/listings?') && String(input).includes('district=Sidi+El+Hani'))).toBe(true))
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/listings/map?') && String(input).includes('district=Sidi+El+Hani'))).toBe(true)
    expect(screen.getByTestId('location')).toHaveTextContent('district=Sidi+El+Hani')
  })

  it('filtre simultanément la liste et la carte autour de la zone cliquée', async () => {
    seedTenant()
    const fetchMock = mockListingApi()
    renderRoute('/listings?city=Monastir&district=Sidi&page=0&size=20', <ListingsPage/>)
    await visibleMap()

    await act(async () => { mapInstance().emit('moveend') })
    expect(screen.getByTestId('location')).not.toHaveTextContent('minLat')

    await act(async () => { mapInstance().emit('click', { latlng: { lat: 35.8, lng: 10.8 } }) })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('minLat=35.75'))
    expect(screen.getByTestId('location')).toHaveTextContent('maxLat=35.85')
    expect(screen.getByTestId('location')).toHaveTextContent('district=Sidi')
    expect(screen.getByText('Zone sélectionnée sur la carte.')).toBeInTheDocument()
    await waitFor(() => expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/listings?') && String(input).includes('minLat=35.75'))).toBe(true))
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/listings/map?') && String(input).includes('minLat=35.75'))).toBe(true)
  })

  it('permet de revenir à toute la ville sans masquer la carte', async () => {
    seedTenant()
    mockListingApi()
    renderRoute('/listings?city=Monastir&page=0&size=20', <ListingsPage/>)
    await visibleMap()
    await act(async () => { mapInstance().emit('click', { latlng: { lat: 35.8, lng: 10.8 } }) })
    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('minLat=35.75'))

    const zone = document.querySelector('.map-panel-zone') as HTMLElement
    await userEvent.click(within(zone).getByRole('button', { name: 'Voir toute la ville' }))
    await waitFor(() => expect(screen.getByTestId('location')).not.toHaveTextContent('minLat'))
    expect(screen.getByRole('application', { name: 'Carte des logements correspondant à la recherche' })).toBeInTheDocument()
    expect(screen.queryByText('Zone sélectionnée sur la carte.')).not.toBeInTheDocument()
  })

  it('reste synchronisée quand l’URL porte déjà une zone', async () => {
    seedTenant()
    mockListingApi()
    renderRoute('/listings?city=Monastir&minLat=35.7&maxLat=35.9&minLng=10.7&maxLng=10.9&page=0&size=20', <ListingsPage/>)
    expect(await visibleMap()).toBeInTheDocument()
    expect(screen.getByText('Zone sélectionnée sur la carte.')).toBeInTheDocument()
  })

  it('sélectionne la ligne du résultat quand son marqueur est cliqué et garde les filtres dans le lien', async () => {
    seedTenant()
    mockListingApi()
    renderRoute('/listings?city=Monastir&district=Sidi&page=0&size=20', <ListingsPage/>)
    await visibleMap()
    await waitFor(() => expect(markerFor(35.786)).toBeDefined())
    const marker = markerFor(35.786)!
    await act(async () => { marker.emit('click') })
    expect(document.querySelector('.listing-row.is-selected')).toHaveTextContent('Studio campus Monastir')
    expect(document.querySelector('.listing-map__listing-card')).toHaveTextContent('Studio campus Monastir')
    expect(document.querySelector('.listing-map__listing-card')).toHaveTextContent('millimes')
    expect(screen.getByRole('link', { name: 'Studio campus Monastir' })).toHaveAttribute('href', '/listings/10?city=Monastir&district=Sidi&page=0&size=20')
  })

  it('indique honnêtement qu’aucun logement publié n’est localisé', async () => {
    seedTenant()
    mockListingApi(detail.photos, [])
    renderRoute('/listings?city=Monastir&page=0&size=20', <ListingsPage/>)
    await visibleMap()
    expect(await screen.findByText('Aucun logement localisé dans cette zone.')).toBeInTheDocument()
    expect(L.marker).not.toHaveBeenCalled()
  })

  it('charge liste, carte et photos sans Bearer pour un visiteur anonyme', async () => {
    const fetchMock = mockListingApi()
    renderRoute('/listings?city=Monastir&page=0&size=20', <ListingsPage/>)
    await screen.findByRole('link', { name: 'Studio campus Monastir' })
    await visibleMap()
    const readingCalls = fetchMock.mock.calls.filter(([input]) => String(input).startsWith('/api/v1/listings'))
    expect(readingCalls.length).toBeGreaterThan(0)
    expect(readingCalls.every(([, init]) => !new Headers(init?.headers).has('Authorization'))).toBe(true)
  })

  it('affiche une carte compacte et la note de position approximative sur la fiche', async () => {
    seedTenant()
    mockListingApi()
    renderRoute('/listings/10?city=Monastir&page=0&size=20', <ListingDetailPage/>)
    expect(await screen.findByRole('application', { name: 'Position approximative du logement' })).toBeInTheDocument()
    expect(screen.getByText('Position approximative, arrondie à environ 100 m.')).toBeInTheDocument()
    expect(L.marker).toHaveBeenCalledWith([35.786, 10.812], expect.anything())
  })

  it('garde la carte de la fiche visible avec une note honnête sans coordonnées', async () => {
    seedTenant()
    vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.includes('/listings/map?')) return jsonResponse([])
      if (url.includes('/listings/10/photos/')) return blobResponse()
      if (/\/listings\/10\/photos(?:$|\?)/.test(url)) return jsonResponse(detail.photos)
      return jsonResponse(detailWithoutCoordinates)
    })
    renderRoute('/listings/10?city=Monastir&page=0&size=20', <ListingDetailPage/>)
    expect(await screen.findByRole('application', { name: 'Position approximative du logement' })).toBeInTheDocument()
    expect(screen.getByText('Ce logement n’a pas de position publiée.')).toBeInTheDocument()
    expect(L.marker).not.toHaveBeenCalled()
  })
})

describe('Actions tardives sur la fiche', () => {
  it('renvoie vers la connexion avec une intention sans charger les favoris', async () => {
    const fetchMock = mockListingApi()
    renderRoute('/listings/10?city=Monastir', <ListingDetailPage/>)
    expect(await screen.findByRole('heading', { name: 'Studio campus Monastir', level: 1 })).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Sauvegarder' }))
    expect(screen.getByTestId('location')).toHaveTextContent('/login')
    expect(JSON.parse(sessionStorage.getItem('logetd.pending-action') || 'null')).toEqual({ listingId: 10, type: 'save' })
    expect(fetchMock.mock.calls.some(([input]) => String(input).includes('/me/favorites'))).toBe(false)
  })

  it('rejoue le favori après le retour de connexion', async () => {
    seedTenant()
    sessionStorage.setItem('logetd.pending-action', JSON.stringify({ listingId: 10, type: 'save' }))
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url === '/api/v1/me/favorites' && init?.method === 'POST') return jsonResponse({ id: 3, listingId: 10, createdAt: '2026-11-29T10:00:00Z', listing: summary }, 201)
      if (url.includes('/me/favorites')) return jsonResponse([{ id: 3, listingId: 10, createdAt: '2026-11-29T10:00:00Z', listing: summary }])
      return listingFetch(input)
    })
    renderRoute('/listings/10?city=Monastir', <ListingDetailPage/>)
    expect(await screen.findByText('Annonce ajoutée à vos favoris.')).toBeInTheDocument()
    expect(sessionStorage.getItem('logetd.pending-action')).toBeNull()
    const saveCall = fetchMock.mock.calls.find(([input, init]) => String(input) === '/api/v1/me/favorites' && init?.method === 'POST')
    expect(saveCall).toBeDefined()
    expect(JSON.parse(String(saveCall?.[1]?.body))).toEqual({ listingId: 10 })
    expect(new Headers(saveCall?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
  })

  it('ouvre la modale de contact et enregistre le message avec le compte connecté', async () => {
    seedTenant()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url === '/api/v1/listings/10/contact') return jsonResponse({ id: 5, listingId: 10, tenantId: 4, ownerId: 2, message: 'Bonjour', status: 'SENT', createdAt: '2026-11-29T10:00:00Z' }, 201)
      if (url.includes('/me/favorites')) return jsonResponse([])
      return listingFetch(input)
    })
    renderRoute('/listings/10?city=Monastir', <ListingDetailPage/>)
    await userEvent.click(await screen.findByRole('button', { name: 'Contacter' }))
    const dialog = screen.getByRole('dialog', { name: 'Contacter à propos de cette annonce' })
    await userEvent.type(within(dialog).getByLabelText('Votre message'), 'Bonjour')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Envoyer le message' }))

    expect(await screen.findByText('Votre demande de contact a été enregistrée.')).toBeInTheDocument()
    const contactCall = fetchMock.mock.calls.find(([input]) => String(input) === '/api/v1/listings/10/contact')
    expect(contactCall).toBeDefined()
    expect(new Headers(contactCall?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
  })
})
