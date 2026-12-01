import { afterEach, describe, expect, it, vi } from 'vitest'
import { openMessagesSocket } from './messagesSocket'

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

function stubTicketFetch(ticket = 'one-time-ticket') {
  const fetchMock = vi.fn(async () => ({
    ok: true,
    status: 200,
    json: async () => ({ ticket, expiresAt: '2026-11-27T21:20:00Z' }),
  }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); FakeWebSocket.instances = [] })

describe('raw messages WebSocket client', () => {
  it('fetches a ticket with the access token in the header and never puts a JWT in the URL', async () => {
    vi.stubGlobal('WebSocket', FakeWebSocket)
    const fetchMock = stubTicketFetch()
    const onSubscribed = vi.fn(); const onMessage = vi.fn(); const onUnavailable = vi.fn()
    const connection = openMessagesSocket(7, 'short-lived-access', { onSubscribed, onMessage, onUnavailable })

    await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(1))
    const [path, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit]
    expect(path).toBe('/api/v1/ws/ticket')
    expect(init.method).toBe('POST')
    expect((init.headers as Headers).get('Authorization')).toBe('Bearer short-lived-access')

    const socket = FakeWebSocket.instances[0]
    const url = new URL(String(socket.url))
    expect(url.pathname).toBe('/ws/messages')
    expect(url.searchParams.get('ticket')).toBe('one-time-ticket')
    expect(url.searchParams.get('token')).toBeNull()
    expect(url.protocol).toBe('ws:')

    socket.open()
    expect(JSON.parse(socket.sent[0])).toEqual({ type: 'SUBSCRIBE', bookingId: 7 })
    socket.receive({ type: 'SUBSCRIBED', bookingId: 7 }); expect(onSubscribed).toHaveBeenCalledOnce()
    const message = { id: 11, bookingId: 7, senderId: 3, content: 'Bonjour', sentAt: '2026-11-27T10:00:00Z', readAt: null }
    socket.receive({ type: 'MESSAGE', bookingId: 8, message }); expect(onMessage).not.toHaveBeenCalled()
    socket.receive({ type: 'MESSAGE', bookingId: 7, message }); expect(onMessage).toHaveBeenCalledWith(message)
    expect(onUnavailable).not.toHaveBeenCalled()
    connection.close(); expect(socket.readyState).toBe(3)
  })

  it('reports a failed ticket request as unavailable without opening a socket', async () => {
    vi.stubGlobal('WebSocket', FakeWebSocket)
    vi.stubGlobal('fetch', vi.fn(async () => ({
      ok: false,
      status: 401,
      json: async () => ({ code: 'UNAUTHENTICATED', message: 'Authentification requise.' }),
    })))
    const onUnavailable = vi.fn()
    openMessagesSocket(7, 'expired-access', { onSubscribed: vi.fn(), onMessage: vi.fn(), onUnavailable })

    await vi.waitFor(() => expect(onUnavailable).toHaveBeenCalledOnce())
    expect(FakeWebSocket.instances).toHaveLength(0)
  })

  it('reports protocol errors and closes from the server as unavailable', async () => {
    vi.stubGlobal('WebSocket', FakeWebSocket)
    stubTicketFetch()
    const onUnavailable = vi.fn()
    openMessagesSocket(7, 'access', { onSubscribed: vi.fn(), onMessage: vi.fn(), onUnavailable })

    await vi.waitFor(() => expect(FakeWebSocket.instances).toHaveLength(1))
    const socket = FakeWebSocket.instances[0]
    socket.receive({ code: 'MESSAGE_NOT_FOR_BOOKING', message: 'Forbidden' })
    socket.close(1008)
    expect(onUnavailable).toHaveBeenCalledOnce()
  })
})
