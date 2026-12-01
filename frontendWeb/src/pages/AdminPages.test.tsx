import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import type { AdminQueueResponse, AuditLogResponse, PageResponse } from '../api/client'
import { AdminAuditPage, AdminDashboardPage, AdminListingsPage, AdminQueuePage } from './AdminPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear() })
function seedAdmin() { localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'admin-access', refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 1, phone: 'masked', email: 'admin@logetd.local', fullName: 'ADMIN', role: 'ADMIN', status: 'ACTIVE' } })) }
const queue: AdminQueueResponse = { pendingListings: [], openReports: [], latePayments: [] }
const audit: PageResponse<AuditLogResponse> = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }
const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })
function renderAdmin(path: string, page: React.ReactNode) { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={client}><AuthProvider><Routes><Route path="/admin" element={page}/><Route path="/admin/queue" element={page}/><Route path="/admin/listings" element={page}/><Route path="/admin/audit" element={page}/></Routes></AuthProvider></QueryClientProvider></MemoryRouter>) }

describe('F6 admin back office', () => {
  it('shows real zero queue counts and the empty audit state without fabricated records', async () => {
    seedAdmin(); const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => String(input).endsWith('/admin/queue') ? jsonResponse(queue) : jsonResponse(audit))
    renderAdmin('/admin', <AdminDashboardPage/>)
    expect(await screen.findByText('Aucune entrée d’audit')).toBeInTheDocument()
    expect(screen.getByText('0', { selector: 'strong' })).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(fetchMock.mock.calls.map(([url]) => String(url))).toEqual(expect.arrayContaining(['/api/v1/admin/queue', '/api/v1/admin/audit?page=0&size=20']))
  })

  it('validates a pending listing through the ADMIN endpoint and refreshes the queue', async () => {
    seedAdmin(); let reads = 0
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/admin/queue')) { reads += 1; return jsonResponse({ ...queue, pendingListings: reads === 1 ? [{ id: 41, title: 'Chambre près du campus', city: 'Monastir', district: 'Centre', status: 'PENDING' }] : [] }) }
      return jsonResponse({ id: 41, title: 'Chambre près du campus', city: 'Monastir', status: 'PUBLISHED' })
    })
    renderAdmin('/admin/queue', <AdminQueuePage/>)
    expect(await screen.findByText('Chambre près du campus')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Valider' }))
    expect(await screen.findByRole('status')).toHaveTextContent('Annonce 41 traitée.')
    const [, init] = fetchMock.mock.calls.find(([url, request]) => String(url).endsWith('/validate') && request?.method === 'POST')!
    expect(String(fetchMock.mock.calls.find(([url]) => String(url).endsWith('/validate'))?.[0])).toBe('/api/v1/admin/listings/41/validate')
    expect(init?.body).toBeUndefined()
    expect(reads).toBeGreaterThan(1)
  })

  it('requires a refusal reason and posts the bounded reason field', async () => {
    seedAdmin(); const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => String(input).endsWith('/admin/queue') ? jsonResponse({ ...queue, pendingListings: [{ id: 42, title: 'Annonce à examiner', status: 'PENDING' }] }) : jsonResponse({ id: 42, status: 'REFUSED' }))
    renderAdmin('/admin/queue', <AdminQueuePage/>)
    await userEvent.click(await screen.findByRole('button', { name: 'Refuser' }))
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    expect(await screen.findByText('Le motif est obligatoire.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Motif du refus' }), 'Photo extérieure manquante')
    await userEvent.click(screen.getByRole('button', { name: 'Confirmer le refus' }))
    await screen.findByText('Annonce 42 traitée.')
    const [, init] = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/refuse'))!
    expect(String(fetchMock.mock.calls.find(([url]) => String(url).endsWith('/refuse'))?.[0])).toBe('/api/v1/admin/listings/42/refuse')
    expect(JSON.parse(String(init?.body))).toEqual({ reason: 'Photo extérieure manquante' })
  })

  it('keeps reports and late payments read-only and paginates audit from URL state', async () => {
    seedAdmin(); const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input) => {
      const url = String(input)
      if (url.endsWith('/admin/queue')) return jsonResponse({ pendingListings: [], openReports: [{ id: 5, listingId: 33, reporterId: 2, reason: 'SCAM', details: 'Demande suspecte', status: 'OPEN' }], latePayments: [{ id: 8, bookingId: 7, amountMillimes: 240000, status: 'DECLARED', declaredAt: '2026-11-25T12:00:00Z' }] })
      if (url.includes('/admin/audit?page=1')) return jsonResponse({ content: [], page: 1, size: 20, totalElements: 21, totalPages: 2 })
      return jsonResponse({ content: [{ id: 18, actorId: 1, action: 'LISTING_VALIDATED', targetType: 'LISTING', targetId: 33, details: 'approved', createdAt: '2026-11-25T12:00:00Z' }], page: 0, size: 20, totalElements: 21, totalPages: 2 })
    })
    renderAdmin('/admin/queue', <AdminQueuePage/>)
    expect(await screen.findByText('Demande suspecte')).toBeInTheDocument()
    expect(screen.getByText(/240/)).toBeInTheDocument()
    const report = screen.getByText('Signalement 5').closest('li')!
    expect(within(report).queryByRole('button')).not.toBeInTheDocument()
    cleanup()
    renderAdmin('/admin/audit?page=0', <AdminAuditPage/>)
    expect(await screen.findByText('LISTING_VALIDATED')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: 'Suivante' }))
    expect(await screen.findByText('Page 2 sur 2')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/v1/admin/audit?page=1&size=20', expect.anything())
  })

  it('lists every existing listing from the ADMIN endpoint', async () => {
    seedAdmin()
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse([
      { id: 12, title: 'Studio campus', city: 'Monastir', district: 'Centre', ownerId: 8, status: 'PUBLISHED', latitude: 35.8, longitude: 10.8 },
      { id: 11, title: 'Chambre à valider', city: 'Monastir', ownerId: 9, status: 'PENDING' },
    ]))
    renderAdmin('/admin/listings', <AdminListingsPage/>)
    expect(await screen.findByRole('link', { name: 'Studio campus' })).toHaveAttribute('href', '/listings/12')
    expect(screen.getByText('Chambre à valider')).toBeInTheDocument()
    expect(screen.getByText('Publiée')).toBeInTheDocument()
    expect(screen.getByText('En attente de validation')).toBeInTheDocument()
    expect(fetchMock.mock.calls.some(([url]) => String(url) === '/api/v1/admin/listings')).toBe(true)
  })
})
