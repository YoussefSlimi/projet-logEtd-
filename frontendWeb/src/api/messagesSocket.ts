import { socketApi, type MessageResponse } from './client'

type MessageSocketCallbacks = {
  onSubscribed: () => void
  onMessage: (message: MessageResponse) => void
  onUnavailable: () => void
}

type MessagesSocketFrame = {
  type?: string
  bookingId?: number
  message?: MessageResponse
  code?: string
  content?: string
}

/**
 * Récupère un ticket court avec l'access token en en-tête HTTP, puis ouvre le WebSocket avec
 * ?ticket=... : aucun JWT ne transite par l'URL (ARR-06). Le ticket est à usage unique.
 */
export function openMessagesSocket(bookingId: number, accessToken: string, callbacks: MessageSocketCallbacks) {
  let disposed = false
  let failed = false
  let socket: WebSocket | null = null
  const unavailable = () => {
    if (disposed || failed) return
    failed = true
    callbacks.onUnavailable()
  }

  void socketApi.ticket(accessToken)
    .then(({ ticket }) => {
      if (disposed || !ticket) return
      const endpoint = new URL('/ws/messages', window.location.href)
      endpoint.protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
      endpoint.searchParams.set('ticket', ticket)
      const current = new WebSocket(endpoint)
      socket = current
      current.onopen = () => {
        if (disposed) return
        try { current.send(JSON.stringify({ type: 'SUBSCRIBE', bookingId })) } catch { unavailable() }
      }
      current.onmessage = (event) => {
        if (disposed || typeof event.data !== 'string') return
        let frame: MessagesSocketFrame
        try { frame = JSON.parse(event.data) as MessagesSocketFrame } catch { return }
        if (frame.type === 'SUBSCRIBED' && frame.bookingId === bookingId) callbacks.onSubscribed()
        else if (frame.type === 'MESSAGE' && frame.bookingId === bookingId && frame.message && typeof frame.message.id === 'number') callbacks.onMessage(frame.message)
        else if (frame.code) unavailable()
      }
      current.onerror = unavailable
      current.onclose = () => { if (!disposed) unavailable() }
    })
    .catch(() => unavailable())

  return {
    close: () => {
      disposed = true
      if (socket && (socket.readyState === WebSocket.OPEN || socket.readyState === WebSocket.CONNECTING)) socket.close(1000)
    },
  }
}
