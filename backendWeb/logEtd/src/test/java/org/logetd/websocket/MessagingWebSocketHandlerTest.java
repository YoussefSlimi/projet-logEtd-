package org.logetd.websocket;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.logetd.domain.user.User;
import org.logetd.dto.MessageRequest;
import org.logetd.dto.MessageResponse;
import org.logetd.service.MessagingService;
import org.logetd.service.MessageBroadcaster;
import org.logetd.service.WebSocketTicketService;
import org.logetd.shared.ApiException;
import org.logetd.shared.UserStatus;
import tools.jackson.databind.ObjectMapper;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.web.socket.CloseStatus;
import org.springframework.web.socket.TextMessage;
import org.springframework.web.socket.WebSocketSession;

import java.net.URI;
import java.time.Instant;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.atLeastOnce;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class MessagingWebSocketHandlerTest {

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Mock
    private WebSocketTicketService ticketService;
    @Mock
    private MessagingService messagingService;
    @Mock
    private MessageBroadcaster broadcaster;
    @Mock
    private WebSocketSession session;

    @Test
    void missingTicketIsRejectedAtHandshake() throws Exception {
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws/messages"));
        when(session.isOpen()).thenReturn(true);
        MessagingWebSocketHandler handler = handler();

        handler.afterConnectionEstablished(session);

        assertSentPayloadContains("UNAUTHENTICATED");
        verify(session).close(any(CloseStatus.class));
        verify(ticketService, never()).consume(any());
        verify(messagingService, never()).send(any(), any());
    }

    @Test
    void invalidOrReusedTicketIsRejectedAtHandshake() throws Exception {
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws/messages?ticket=reused"));
        when(session.isOpen()).thenReturn(true);
        when(ticketService.consume("reused")).thenThrow(
                new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_TICKET", "Ticket déjà utilisé."));
        MessagingWebSocketHandler handler = handler();

        handler.afterConnectionEstablished(session);

        assertSentPayloadContains("INVALID_TICKET");
        verify(session).close(any(CloseStatus.class));
    }

    @Test
    void accessTokenInQueryIsNoLongerAccepted() throws Exception {
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws/messages?token=access-jwt"));
        when(session.isOpen()).thenReturn(true);
        MessagingWebSocketHandler handler = handler();

        handler.afterConnectionEstablished(session);

        assertSentPayloadContains("UNAUTHENTICATED");
        verify(ticketService, never()).consume(any());
    }

    @Test
    void subscribeRegistersSessionForBooking() throws Exception {
        authenticateWithTicket("ticket-subscribe");
        MessagingWebSocketHandler handler = handler();
        when(session.getId()).thenReturn("s1");
        when(session.isOpen()).thenReturn(true);

        handler.afterConnectionEstablished(session);
        handler.handleMessage(session, new TextMessage("{\"type\":\"SUBSCRIBE\",\"bookingId\":7}"));

        verify(ticketService).consume("ticket-subscribe");
        verify(messagingService).requireBookingParticipant(any(), org.mockito.ArgumentMatchers.eq(7L));
        verify(broadcaster).subscribe(7L, session);
        assertSentPayloadContains("SUBSCRIBED");
    }

    @Test
    void messageFrameUsesSameServiceAsRestFallback() throws Exception {
        authenticateWithTicket("ticket-message");
        MessagingWebSocketHandler handler = handler();
        when(session.getId()).thenReturn("s1");
        when(messagingService.send(any(), any())).thenReturn(new MessageResponse(
                11L, 7L, 1L, "Bonjour", Instant.now(), null));

        handler.afterConnectionEstablished(session);
        handler.handleMessage(session, new TextMessage(
                "{\"type\":\"MESSAGE\",\"bookingId\":7,\"content\":\"Bonjour\"}"));

        ArgumentCaptor<MessageRequest> request = ArgumentCaptor.forClass(MessageRequest.class);
        verify(messagingService).send(any(), request.capture());
        assertEquals(7L, request.getValue().bookingId());
        assertEquals("Bonjour", request.getValue().content());
    }

    @Test
    void unauthenticatedSessionCannotSendMessages() throws Exception {
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws/messages"));
        when(session.getId()).thenReturn("s1");
        MessagingWebSocketHandler handler = handler();

        handler.afterConnectionEstablished(session);
        handler.handleMessage(session, new TextMessage(
                "{\"type\":\"MESSAGE\",\"bookingId\":7,\"content\":\"Bonjour\"}"));

        verify(messagingService, never()).send(any(), any());
    }

    private MessagingWebSocketHandler handler() {
        return new MessagingWebSocketHandler(ticketService, messagingService, broadcaster, objectMapper);
    }

    private void authenticateWithTicket(String ticket) {
        when(session.getUri()).thenReturn(URI.create("ws://localhost/ws/messages?ticket=" + ticket));
        when(ticketService.consume(ticket)).thenReturn(activeUser(1L));
    }

    private User activeUser(Long id) {
        User user = new User();
        user.setId(id);
        user.setStatus(UserStatus.ACTIVE);
        return user;
    }

    private void assertSentPayloadContains(String fragment) throws Exception {
        ArgumentCaptor<TextMessage> sent = ArgumentCaptor.forClass(TextMessage.class);
        verify(session, atLeastOnce()).sendMessage(sent.capture());
        boolean found = sent.getAllValues().stream()
                .anyMatch(message -> message.getPayload().contains(fragment));
        assertTrue(found, "Trame attendue contenant " + fragment);
    }
}
