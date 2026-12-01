import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { OwnerBookingsPage, OwnerVisitsPage, TenantBookingCreatePage, TenantVisitCreatePage, TenantVisitProofPage, TenantVisitsPage } from './TransactionsPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); localStorage.clear() })

function seed(role: 'TENANT' | 'OWNER') {
  localStorage.setItem('logetd.session', JSON.stringify({ accessToken: `${role.toLowerCase()}-access`, refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: role === 'TENANT' ? 17 : 21, phone: '+21600000000', email: `${role.toLowerCase()}@example.test`, fullName: role, role, status: 'ACTIVE' } }))
}

function renderRoute(path: string, page: 'booking' | 'owner-booking' | 'visit' | 'owner-visit' | 'proof' | 'visits') {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  const pages = { booking: <TenantBookingCreatePage/>, 'owner-booking': <OwnerBookingsPage/>, visit: <TenantVisitCreatePage/>, 'owner-visit': <OwnerVisitsPage/>, proof: <TenantVisitProofPage/>, visits: <TenantVisitsPage/> }
  return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={queryClient}><AuthProvider><Routes><Route path="*" element={pages[page]}/></Routes></AuthProvider></QueryClientProvider></MemoryRouter>)
}

const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
const listing = { id: 10, title: 'Studio campus', city: 'Monastir', genderRule: 'MIXED', status: 'PUBLISHED', places: [{ id: 42, label: 'Chambre A', monthlyRentMillimes: 350000 }] }

describe('F4 booking and visit flows', () => {
  it('requests a booking with dates and place only, then saves the returned ID locally', async () => {
    seed('TENANT')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => String(input).endsWith('/listings/10') ? jsonResponse(listing) : jsonResponse({ id: 7, placeId: 42, listingId: 10, tenantId: 17, status: 'REQUESTED', startDate: '2030-01-03', endDate: '2030-01-12', depositMillimes: 0 }, 201))
    renderRoute('/tenant/bookings/new?listingId=10&placeId=42', 'booking')
    await screen.findByText('Studio campus, Monastir')
    fireEvent.change(screen.getByLabelText(/Arrivée souhaitée/), { target: { value: '2030-01-03' } })
    fireEvent.change(screen.getByLabelText(/Départ souhaité/), { target: { value: '2030-01-12' } })
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }))
    expect(await screen.findByText(/Demande 7 reçue/)).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(String(call?.[0])).toContain('/api/v1/bookings')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ placeId: 42, startDate: '2030-01-03', endDate: '2030-01-12' })
    expect(new Headers(call?.[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(localStorage.getItem('logetd.tenant-bookings.17')).toContain('"id":7')
  })

  it('applies the owner-selected booking transition to its exact endpoint and shows the server state', async () => {
    seed('OWNER')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ id: 7, placeId: 42, listingId: 10, tenantId: 17, status: 'ACCEPTED', startDate: '2030-01-03', endDate: '2030-01-12', depositMillimes: 0 }))
    renderRoute('/owner/bookings', 'owner-booking')
    await userEvent.type(screen.getByRole('textbox', { name: 'Identifiant de réservation' }), '7')
    await userEvent.click(screen.getByRole('combobox', { name: 'Transition souhaitée' }))
    await userEvent.click(await screen.findByRole('option', { name: 'Passer en attente du dépôt' }))
    await userEvent.click(screen.getByRole('button', { name: 'Appliquer la transition' }))
    expect(await screen.findByText('Acceptée')).toBeInTheDocument()
    const call = fetchMock.mock.calls[0]
    expect(String(call[0])).toContain('/api/v1/bookings/7/deposit-pending')
    expect(call[1]?.method).toBe('POST')
  })

  it('requests a future visit with an ISO timestamp and remembers the API response', async () => {
    seed('TENANT')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => String(input).endsWith('/listings/10') ? jsonResponse(listing) : jsonResponse({ id: 100, listingId: 10, tenantId: 17, ownerId: 21, scheduledAt: '2030-01-02T10:00:00Z', status: 'REQUESTED', provenAt: null, proofCode: null }, 201))
    renderRoute('/tenant/visits/new?listingId=10', 'visit')
    await screen.findByText('Studio campus, Monastir')
    fireEvent.change(screen.getByLabelText(/Date et heure souhaitées/), { target: { value: '2030-01-02T10:00' } })
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la demande' }))
    expect(await screen.findByText('Demande de visite 100 reçue.')).toBeInTheDocument()
    const call = fetchMock.mock.calls.find(([, init]) => init?.method === 'POST')
    expect(String(call?.[0])).toContain('/api/v1/visits')
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ listingId: 10, scheduledAt: new Date('2030-01-02T10:00').toISOString() })
    expect(localStorage.getItem('logetd.tenant-visits.17')).toContain('"id":100')
  })

  it('confirms a visit as owner and shows only the one-time proofCode returned by the API', async () => {
    seed('OWNER')
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ id: 100, listingId: 10, tenantId: 17, ownerId: 21, scheduledAt: '2030-01-02T10:00:00Z', status: 'CONFIRMED', provenAt: null, proofCode: '004281' }))
    renderRoute('/owner/visits', 'owner-visit')
    await userEvent.type(screen.getByRole('textbox', { name: 'Identifiant de visite' }), '100')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer la visite' }))
    expect(await screen.findByLabelText('Code de preuve')).toHaveTextContent('004281')
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/visits/100/confirm')
  })

  it('submits the six-digit tenant proof without optional coordinates and replaces the local state', async () => {
    seed('TENANT')
    localStorage.setItem('logetd.tenant-visits.17', JSON.stringify([{ id: 100, listingId: 10, tenantId: 17, ownerId: 21, scheduledAt: '2030-01-02T10:00:00Z', status: 'REQUESTED', provenAt: null, proofCode: null }]))
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ id: 100, listingId: 10, tenantId: 17, ownerId: 21, scheduledAt: '2030-01-02T10:00:00Z', status: 'PROVEN', provenAt: '2030-01-02T10:10:00Z', proofCode: null }))
    renderRoute('/tenant/visits/proof?visitId=100', 'proof')
    await userEvent.type(screen.getByRole('textbox', { name: 'Code de preuve' }), '004281')
    await userEvent.click(screen.getByRole('button', { name: 'Valider la preuve' }))
    expect(await screen.findByText('Visite 100 prouvée par le serveur.')).toBeInTheDocument()
    expect(String(fetchMock.mock.calls[0][0])).toContain('/api/v1/visits/100/proof')
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ proofCode: '004281' })
    expect(localStorage.getItem('logetd.tenant-visits.17')).toContain('"status":"PROVEN"')
  })

  it('labels the missing visits history route specifically on the tenant visits register', async () => {
    seed('TENANT')
    localStorage.setItem('logetd.tenant-visits.17', JSON.stringify([{ id: 100, listingId: 10, tenantId: 17, ownerId: 21, scheduledAt: '2030-01-02T10:00:00Z', status: 'REQUESTED', provenAt: null, proofCode: null }]))
    renderRoute('/tenant/visits', 'visits')
    expect(await screen.findByText(/L’API ne propose pas de lecture des visites/)).toBeInTheDocument()
    expect(screen.queryByText(/lecture des réservations/)).not.toBeInTheDocument()
  })
})
