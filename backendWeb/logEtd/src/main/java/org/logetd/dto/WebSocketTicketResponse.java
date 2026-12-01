package org.logetd.dto;

import java.time.Instant;

/** Ticket de handshake WebSocket : valeur opaque à usage unique et date d'expiration. */
public record WebSocketTicketResponse(String ticket, Instant expiresAt) {
}
