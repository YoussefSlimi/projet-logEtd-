import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { AuthProvider } from '../auth/AuthContext'
import { MessagesPage } from './OperationsPages'

class FakeWebSocket {
  static OPEN = 1
  static CONNECTING = 0
  static instances: FakeWebSocket[] = []
  readyState = FakeWebSocket.CONNECTING
  onopen: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  readonly sent: string[] = []
  constructor(readonly url: string | URL) { FakeWebSocket.instances.push(this) }
  send(frame: string) { this.sent.push(frame) }
  open() { this.readyState = FakeWebSocket.OPEN; this.onopen?.({} as Event) }
  receive(frame: unknown) { this.onmessage?.({ data: JSON.stringify(frame) } as MessageEvent) }
  close(code = 1000) { this.readyState = 3; this.onclose?.({ code } as CloseEvent) }
}

afterEach(() => { cleanup(); vi.restoreAllMocks(); vi.unstubAllGlobals(); FakeWebSocket.instances = []; sessionStorage.clear(); localStorage.clear() })

describe('F7 live messages', () => {
  it('subscribes to the booking, shows incoming broadcasts, and keeps sending through REST', async () => {
    vi.stubGlobal('WebSocket', FakeWebSocket)
    localStorage.setItem('logetd.session', JSON.stringify({ accessToken: 'tenant-access', refreshToken: 'tenant-refresh', tokenType: 'Bearer', expiresIn: 900, user: { id: 17, phone: 'masked', email: 'tenant@example.test', fullName: 'Locataire', role: 'TENANT', status: 'ACTIVE' } }))
    const fetchMock = vi.spyOn(globalThis, 'fetch').mockImplementation(async (input, init) => {
      if (String(input).endsWith('/api/v1/ws/ticket')) {
        return new Response(JSON.stringify({ ticket: 'one-time-ticket', expiresAt: '2030-01-02T12:00:00Z' }), { headers: { 'Content-Type': 'application/json' } })
      }
      return init?.method === 'POST'
        ? new Response(JSON.stringify({ id: 12, bookingId: 7, senderId: 17, content: 'Ma réponse', sentAt: '2026-11-27T11:00:00Z', readAt: null }), { status: 201, headers: { 'Content-Type': 'application/json' } })
        : new Response(JSON.stringify({ content: [], page: 0, size: 20, totalElements: 0, totalPages: 0 }), { headers: { 'Content-Type': 'application/json' } })
    })
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } })
    render(<MemoryRouter initialEntries={['/bookings/7/messages']}><QueryClientProvider client={queryClient}><AuthProvider><Routes><Route path="/bookings/:bookingId/messages" element={<MessagesPage/>}/></Routes></AuthProvider></QueryClientProvider></MemoryRouter>)
    expect(await screen.findByText('Aucun message dans cette page.')).toBeInTheDocument()
    const socket = FakeWebSocket.instances[0]
    const ticketCall = fetchMock.mock.calls.find(([url]) => String(url).endsWith('/api/v1/ws/ticket'))!
    expect(new Headers(ticketCall[1]?.headers).get('Authorization')).toBe('Bearer tenant-access')
    const socketUrl = new URL(String(socket.url))
    expect(socketUrl.searchParams.get('ticket')).toBe('one-time-ticket')
    expect(socketUrl.searchParams.get('token')).toBeNull()
    socket.open()
    expect(JSON.parse(socket.sent[0])).toEqual({ type: 'SUBSCRIBE', bookingId: 7 })
    socket.receive({ type: 'SUBSCRIBED', bookingId: 7 })
    expect(await screen.findByText('Messages en direct connectés.')).toBeInTheDocument()
    socket.receive({ type: 'MESSAGE', bookingId: 7, message: { id: 11, bookingId: 7, senderId: 21, content: 'Bonjour en direct', sentAt: '2026-11-27T10:00:00Z', readAt: null } })
    expect(await screen.findByText('Bonjour en direct')).toBeInTheDocument()
    await userEvent.type(screen.getByRole('textbox', { name: 'Votre message' }), 'Ma réponse')
    await userEvent.click(screen.getByRole('button', { name: 'Envoyer' }))
    expect(await screen.findByText('Ma réponse')).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls.find(([callUrl, request]) => String(callUrl).endsWith('/api/v1/messages') && request?.method === 'POST')!
    expect(String(url)).toBe('/api/v1/messages')
    expect(JSON.parse(String(init?.body))).toEqual({ bookingId: 7, content: 'Ma réponse' })
    expect(socket.sent).toHaveLength(1)
  })
})
