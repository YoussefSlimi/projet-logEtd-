import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ReactNode } from 'react'
import { act, cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import * as L from 'leaflet'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { OwnerCreatePage, OwnerListingsPage, OwnerPhotosPage, OwnerPlacePage } from './OwnerPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.clearAllMocks(); vi.unstubAllGlobals(); localStorage.clear() })

function seedOwner() {
  localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'owner-access', refreshToken: 'owner-refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 8, phone: '+21600000008', email: 'owner@example.test', fullName: 'Propriétaire', role: 'OWNER', status: 'ACTIVE' } }))
}

function renderOwner(path: string, children: ReactNode) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><AuthProvider><Routes>
    <Route path="/owner/listings" element={<OwnerListingsPage/>}/>
    <Route path="/owner/listings/new" element={<OwnerCreatePage/>}/>
    <Route path="/owner/listings/:id/photos" element={<OwnerPhotosPage/>}/>
    <Route path="/owner/listings/:id/place" element={<OwnerPlacePage/>}/>
  </Routes>{children}</AuthProvider></QueryClientProvider></MemoryRouter>)
}

const photo = (id: number, exterior = false) => ({ id, url: `/api/v1/listings/10/photos/${id}`, exterior, sortOrder: id - 1 })
const listing = (overrides: Record<string, unknown> = {}) => ({ id: 10, title: 'Studio campus', city: 'Monastir', genderRule: 'MIXED', status: 'DRAFT', photos: [], places: [], ...overrides })
const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
const blobResponse = () => new Response(new Blob(['octets'], { type: 'image/jpeg' }), { status: 200, headers: { 'Content-Type': 'image/jpeg' } })

describe('F3 owner listing flow with ARR-04 photos', () => {
  it('creates a listing with the documented fields and opens the photo step', async () => {
    seedOwner()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/listings/10/photos')) return jsonResponse([])
      if (url.endsWith('/listings') && init?.method === 'POST') return jsonResponse(listing())
      return jsonResponse(listing())
    })
    renderOwner('/owner/listings/new', null)
    await userEvent.type(screen.getByRole('textbox', { name: /Titre de l’annonce/ }), 'Studio campus')
    await userEvent.click(screen.getByRole('combobox', { name: 'Règle de genre' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Mixte' }))
    await userEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    await screen.findByLabelText(/Choisir les fichiers image/)
    const createCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(String(createCall?.[0])).toContain('/api/v1/listings')
    expect(new Headers(createCall?.[1]?.headers).get('Authorization')).toBe('Bearer owner-access')
    expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({ title: 'Studio campus', city: 'Monastir', genderRule: 'MIXED', furnished: false, chargesIncluded: false, internetIncluded: false })
    expect(localStorage.getItem('logetd.owner-listings.8')).toBe('["10"]')
  })

  it('shows saved photos from the protected route and posts multipart files', async () => {
    seedOwner()
    vi.stubGlobal('URL', Object.assign(class extends globalThis.URL {}, { createObjectURL: vi.fn(() => 'blob:photo'), revokeObjectURL: vi.fn() }))
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.includes('/listings/10/photos/') && init?.method !== 'POST') return blobResponse()
      if (url.endsWith('/listings/10/photos') && init?.method !== 'POST') return jsonResponse([photo(1, true), photo(2), photo(3)])
      if (url.endsWith('/listings/10/photos') && init?.method === 'POST') return jsonResponse(listing({ photos: [photo(1, true), photo(2), photo(3), photo(4), photo(5), photo(6)] }))
      return jsonResponse(listing())
    })
    renderOwner('/owner/listings/10/photos', null)
    await screen.findByLabelText(/Choisir les fichiers image/)
    expect(await screen.findByAltText('Photo 1 de l’annonce Studio campus')).toHaveAttribute('src', 'blob:photo')
    expect(screen.getByText('3 photo(s) déjà enregistrée(s).')).toBeInTheDocument()
    expect(screen.getByText('Extérieure')).toBeInTheDocument()
    const photoCall = fetchMock.mock.calls.find(([input, init]) => String(input).endsWith('/photos/1') && init?.method !== 'POST')
    expect(new Headers(photoCall?.[1]?.headers).get('Authorization')).toBe('Bearer owner-access')

    const files = ['façade.jpg', 'chambre.png', 'cuisine.webp'].map((name, index) => new File([`photo-${index}`], name, { type: ['image/jpeg', 'image/png', 'image/webp'][index] }))
    await userEvent.upload(screen.getByLabelText(/Choisir les fichiers image/), files)
    await userEvent.click(screen.getAllByRole('checkbox', { name: 'Photo extérieure' })[0])
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer les photos' }))
    await screen.findByText('Définissez une place')
    const uploadCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    const body = uploadCall?.[1]?.body as FormData
    expect(String(uploadCall?.[0])).toContain('/api/v1/listings/10/photos')
    expect(body.getAll('files')).toHaveLength(3)
    expect(body.getAll('exterior')).toEqual(['true', 'false', 'false'])
  })

  it('adds millime amounts and shows the API PENDING status in My listings', async () => {
    seedOwner()
    localStorage.setItem('logetd.owner-listings.8', '["10"]')
    let placeAdded = false
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/listings/mine')) return jsonResponse([listing({ status: placeAdded ? 'PENDING' : 'DRAFT', photos: [photo(1, true), photo(2), photo(3)], places: placeAdded ? [{ id: 12, label: 'Chambre A', monthlyRentMillimes: 350000 }] : [] })])
      if (url.endsWith('/listings/10/places') && init?.method === 'POST') { placeAdded = true; return jsonResponse(listing({ status: 'PENDING', photos: [photo(1, true), photo(2), photo(3)], places: [{ id: 12, label: 'Chambre A', monthlyRentMillimes: 350000 }] })) }
      return jsonResponse(listing({ status: placeAdded ? 'PENDING' : 'DRAFT', photos: [photo(1, true), photo(2), photo(3)], places: placeAdded ? [{ id: 12, label: 'Chambre A', monthlyRentMillimes: 350000 }] : [] }))
    })
    renderOwner('/owner/listings/10/place', null)
    await screen.findByRole('textbox', { name: /Nom de la place/ })
    await userEvent.type(screen.getByRole('textbox', { name: /Nom de la place/ }), 'Chambre A')
    await userEvent.type(screen.getByRole('spinbutton', { name: /Loyer mensuel en millimes/ }), '350000')
    await userEvent.type(screen.getByRole('spinbutton', { name: /Charges mensuelles en millimes/ }), '50000')
    await userEvent.type(screen.getByLabelText('Détail des estimations'), 'Électricité et eau')
    await userEvent.clear(screen.getByRole('spinbutton', { name: /Montant des estimations en millimes/ }))
    await userEvent.type(screen.getByRole('spinbutton', { name: /Montant des estimations en millimes/ }), '15000')
    await userEvent.click(screen.getByRole('button', { name: 'Ajouter la place' }))
    expect(await screen.findByText('En attente de validation')).toBeInTheDocument()
    const placeCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(String(placeCall?.[0])).toContain('/api/v1/listings/10/places')
    expect(JSON.parse(String(placeCall?.[1]?.body))).toEqual({ label: 'Chambre A', monthlyRentMillimes: 350000, chargesMillimes: 50000, estimations: 'Électricité et eau', estimationsMillimes: 15000 })
  })

  it('loads every owner listing from the backend, including after a new login', async () => {
    seedOwner()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([listing({ status: 'PENDING' })]))
    renderOwner('/owner/listings', null)
    expect(await screen.findByRole('link', { name: 'Studio campus' })).toBeInTheDocument()
    const mineCall = fetchMock.mock.calls.find(([input]) => String(input).endsWith('/api/v1/listings/mine'))
    expect(mineCall).toBeTruthy()
    expect(new Headers(mineCall?.[1]?.headers).get('Authorization')).toBe('Bearer owner-access')
    expect(screen.getByText(/chargée depuis le backend/i)).toBeInTheDocument()
  })
})

function lastMap() {
  return vi.mocked(L.map).mock.results.at(-1)!.value as unknown as { emit: (event: string, ...args: unknown[]) => void }
}

function lastMarker() {
  return vi.mocked(L.marker).mock.results.at(-1)!.value as unknown as {
    setLatLng: (position: { lat: number; lng: number }) => unknown
    emit: (event: string) => void
  }
}

async function fillRequiredDraft() {
  await userEvent.type(screen.getByRole('textbox', { name: /Titre de l’annonce/ }), 'Studio campus')
  await userEvent.click(screen.getByRole('combobox', { name: 'Règle de genre' }))
  await userEvent.click(await screen.findByRole('option', { name: 'Mixte' }))
}

describe('CARTE — position du logement côté propriétaire', () => {
  it('remplit la latitude et la longitude depuis la carte, permet de déplacer le marqueur et envoie la paire dans le brouillon', async () => {
    seedOwner()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      const url = String(input)
      if (url.endsWith('/listings/10/photos')) return jsonResponse([])
      if (url.endsWith('/listings') && init?.method === 'POST') return jsonResponse(listing())
      return jsonResponse(listing())
    })
    renderOwner('/owner/listings/new', null)
    expect(await screen.findByRole('application', { name: 'Choisir la position du logement sur la carte' })).toBeInTheDocument()
    await act(async () => { lastMap().emit('click', { latlng: { lat: 35.801234567, lng: 10.789876543 } }) })
    expect(screen.getByRole('spinbutton', { name: 'Latitude' })).toHaveValue(35.801235)
    expect(screen.getByRole('spinbutton', { name: 'Longitude' })).toHaveValue(10.789877)
    expect(screen.getByText('Position choisie')).toBeInTheDocument()
    await act(async () => { lastMarker().setLatLng({ lat: 35.81, lng: 10.82 }); lastMarker().emit('dragend') })
    expect(screen.getByRole('spinbutton', { name: 'Latitude' })).toHaveValue(35.81)
    expect(screen.getByRole('spinbutton', { name: 'Longitude' })).toHaveValue(10.82)
    await fillRequiredDraft()
    await userEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    await screen.findByLabelText(/Choisir les fichiers image/)
    const createCall = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(JSON.parse(String(createCall?.[1]?.body))).toMatchObject({ title: 'Studio campus', latitude: 35.81, longitude: 10.82 })
    expect(fetchMock.mock.calls.every(([input]) => !String(input).includes('tile.openstreetmap.org'))).toBe(true)
  })

  it('refuse une paire incomplète et n’envoie aucun brouillon', async () => {
    seedOwner()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(listing()))
    renderOwner('/owner/listings/new', null)
    await screen.findByRole('application', { name: 'Choisir la position du logement sur la carte' })
    await fillRequiredDraft()
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Latitude' }), '35.78')
    await userEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    expect(await screen.findByText('Saisissez la latitude et la longitude ensemble.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })

  it('refuse des coordonnées hors bornes et n’envoie aucun brouillon', async () => {
    seedOwner()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse(listing()))
    renderOwner('/owner/listings/new', null)
    await screen.findByRole('application', { name: 'Choisir la position du logement sur la carte' })
    await fillRequiredDraft()
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Latitude' }), '91')
    await userEvent.type(screen.getByRole('spinbutton', { name: 'Longitude' }), '181')
    await userEvent.click(screen.getByRole('button', { name: 'Créer le brouillon' }))
    expect(await screen.findByText('La latitude doit être comprise entre -90 et 90.')).toBeInTheDocument()
    expect(screen.getByText('La longitude doit être comprise entre -180 et 180.')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([, init]) => init?.method === 'POST')).toBe(false)
  })
})
