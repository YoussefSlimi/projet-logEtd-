import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { ListingReportPage, MessagesPage, PaymentCreatePage, PaymentsPage } from './OperationsPages'

afterEach(() => { cleanup(); vi.restoreAllMocks(); sessionStorage.clear(); localStorage.clear() })
function seed(role: 'TENANT' | 'OWNER') { localStorage.setItem('logetd.session', JSON.stringify({ accessToken: `${role.toLowerCase()}-access`, refreshToken: 'refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: role === 'TENANT' ? 17 : 21, phone: 'masked', email: 'user@example.test', fullName: role, role, status: 'ACTIVE' } })) }
function renderRoute(path: string, page: React.ReactNode) { const client = new QueryClient({ defaultOptions: { queries: { retry: false } } }); const route = path.split('?')[0].replace(/\/\d+(?=\/)/, path.includes('/listings/') ? '/:id' : '/:bookingId'); return render(<MemoryRouter initialEntries={[path]}><QueryClientProvider client={client}><AuthProvider><Routes><Route path={route} element={page}/></Routes></AuthProvider></QueryClientProvider></MemoryRouter>) }
const jsonResponse = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } })

describe('F5 payments, messages, and reports', () => {
  it('declares a payment as multipart with proof, integer millimes, and a stable idempotency key', async () => {
    seed('TENANT'); const file = new File(['receipt'], 'recu.pdf', { type: 'application/pdf' })
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new Error('offline')).mockResolvedValue(jsonResponse({ id: 9, bookingId: 7, tenantId: 17, paymentType: 'DEPOSIT', paymentMethod: 'D17', amountMillimes: 50000, status: 'DECLARED', tenantDeclared: true, ownerConfirmed: false, declaredAt: '2030-01-02T12:00:00Z', confirmedAt: null, proofPath: 'proof-file.pdf' }, 201))
    renderRoute('/bookings/7/payments/new', <PaymentCreatePage/>)
    await userEvent.type(screen.getByRole('textbox', { name: 'Montant en millimes' }), '50000')
    await userEvent.upload(screen.getByLabelText('Preuve du paiement'), file)
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la déclaration' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('offline')
    const firstKey = new Headers(fetchMock.mock.calls[0][1]?.headers).get('Idempotency-Key')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer la déclaration' }))
    expect(await screen.findByText('Déclaration 9 reçue')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[0]
    expect(String(url)).toContain('/api/v1/payments')
    expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer tenant-access')
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBeTruthy()
    expect(new Headers(init?.headers).get('Idempotency-Key')).toBe(firstKey)
    expect(new Headers(init?.headers).has('Content-Type')).toBe(false)
    expect(init?.body).toBeInstanceOf(FormData)
    const body = init?.body as FormData
    expect(body.get('bookingId')).toBe('7'); expect(body.get('amountMillimes')).toBe('50000'); expect(body.get('proof')).toBe(file)
  })

  it('loads payment history and confirms a declared payment with a session-persisted key and no body', async () => {
    seed('OWNER'); const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (_url, init) => init?.method === 'POST' ? jsonResponse({ id: 9, bookingId: 7, tenantId: 17, paymentType: 'DEPOSIT', paymentMethod: 'D17', amountMillimes: 50000, status: 'CONFIRMED', tenantDeclared: true, ownerConfirmed: true, declaredAt: '2030-01-02T12:00:00Z', confirmedAt: '2030-01-03T12:00:00Z', proofPath: 'proof.pdf' }) : jsonResponse({ content: [{ id: 9, bookingId: 7, tenantId: 17, paymentType: 'DEPOSIT', paymentMethod: 'D17', amountMillimes: 50000, status: 'DECLARED', tenantDeclared: true, ownerConfirmed: false, declaredAt: '2030-01-02T12:00:00Z', confirmedAt: null, proofPath: 'proof.pdf' }], page: 0, size: 20, totalElements: 1, totalPages: 1 }))
    renderRoute('/bookings/7/payments', <PaymentsPage/>)
    await userEvent.click(await screen.findByRole('button', { name: 'Confirmer la réception' }))
    expect(await screen.findByText('Paiement 9 : Confirmé.')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls.find(([, request]) => request?.method === 'POST')!
    expect(String(url)).toContain('/api/v1/payments/9/confirm'); expect(init?.body).toBeUndefined(); expect(new Headers(init?.headers).get('Idempotency-Key')).toBeTruthy()
  })

  it('reads a booking message page and sends the exact REST payload', async () => {
    seed('TENANT'); const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (url, init) => {
      if (String(url).endsWith('/api/v1/ws/ticket')) return jsonResponse({ ticket: 'one-time-ticket', expiresAt: '2030-01-02T12:00:00Z' })
      return init?.method === 'POST' ? jsonResponse({ id: 12, bookingId: 7, senderId: 17, content: 'Bonjour', sentAt: '2030-01-02T12:00:00Z', readAt: null }, 201) : jsonResponse({ content: [{ id: 11, bookingId: 7, senderId: 21, content: 'Le bail est prêt.', sentAt: '2030-01-02T11:00:00Z', readAt: null }], page: 0, size: 20, totalElements: 1, totalPages: 1 })
    })
    renderRoute('/bookings/7/messages', <MessagesPage/>)
    expect(await screen.findByText('Le bail est prêt.')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message' }), 'Bonjour')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(await screen.findByRole('textbox', { name: 'Votre message' })).toHaveValue('')
    const call = fetchMock.mock.calls.find(([url, init]) => String(url).endsWith('/api/v1/messages') && init?.method === 'POST')!
    expect(String(call[0])).toContain('/api/v1/messages'); expect(JSON.parse(String(call[1]?.body))).toEqual({ bookingId: 7, content: 'Bonjour' })
  })

  it('sends only a contract report reason and optional details', async () => {
    seed('TENANT'); const fetchMock = vi.spyOn(globalThis, 'fetch').mockResolvedValue(jsonResponse({ id: 4, listingId: 31, reporterId: 17, reason: 'SCAM', details: 'Le paiement demandé est incohérent.', status: 'OPEN' }, 201))
    renderRoute('/listings/31/report', <ListingReportPage/>)
    await userEvent.click(screen.getByRole('combobox', { name: 'Motif' })); await userEvent.click(await screen.findByRole('option', { name: 'Arnaque' }))
    await userEvent.type(screen.getByRole('textbox', { name: 'Détails facultatifs' }), 'Le paiement demandé est incohérent.')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer le signalement' }))
    expect(await screen.findByText('Statut OPEN pour le signalement 4')).toBeInTheDocument()
    expect(JSON.parse(String(fetchMock.mock.calls[0][1]?.body))).toEqual({ listingId: 31, reason: 'SCAM', details: 'Le paiement demandé est incohérent.' })
  })
})
