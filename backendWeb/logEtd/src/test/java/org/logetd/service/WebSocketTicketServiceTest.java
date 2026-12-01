package org.logetd.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.logetd.domain.user.User;
import org.logetd.domain.user.UserRepository;
import org.logetd.dto.WebSocketTicketResponse;
import org.logetd.security.JwtService;
import org.logetd.shared.ApiException;
import org.logetd.shared.Role;
import org.logetd.shared.UserStatus;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

@ExtendWith(MockitoExtension.class)
class WebSocketTicketServiceTest {

    // Fixture de test uniquement : jamais utilisée par l'application (voir D-010).
    private static final String SECRET = "bG9nZXRkLXRlc3Qtb25seS1rZXktbm90LWEtc2VjcmV0LTMyYnl0ZXMtcGx1cw==";

    private final JwtService jwtService = new JwtService(SECRET, 900, 604800);

    @Mock
    private UserRepository userRepository;

    @Test
    void issueReturnsTicketWithExpiry() {
        WebSocketTicketService service = service(60);
        User user = activeUser(1L);

        WebSocketTicketResponse response = service.issue(user);

        assertNotNull(response.ticket());
        assertTrue(response.ticket().length() > 20);
        assertTrue(response.expiresAt().isAfter(java.time.Instant.now()));
        verify(userRepository, never()).findById(1L);
    }

    @Test
    void consumeResolvesUserAndIsSingleUse() {
        WebSocketTicketService service = service(60);
        when(userRepository.findById(1L)).thenReturn(Optional.of(activeUser(1L)));
        String ticket = service.issue(activeUser(1L)).ticket();

        User resolved = service.consume(ticket);

        assertEquals(1L, resolved.getId());
        ApiException second = assertThrows(ApiException.class, () -> service.consume(ticket));
        assertEquals("INVALID_TICKET", second.getCode());
        verify(userRepository).findById(1L);
    }

    @Test
    void consumeRejectsAccessToken() {
        WebSocketTicketService service = service(60);
        String accessToken = jwtService.generateAccessToken(1L, Role.TENANT);

        ApiException ex = assertThrows(ApiException.class, () -> service.consume(accessToken));

        assertEquals("INVALID_TICKET", ex.getCode());
        verify(userRepository, never()).findById(1L);
    }

    @Test
    void consumeRejectsExpiredTicket() {
        WebSocketTicketService service = service(-1);
        String expired = service.issue(activeUser(1L)).ticket();

        ApiException ex = assertThrows(ApiException.class, () -> service.consume(expired));

        assertEquals("INVALID_TICKET", ex.getCode());
        verify(userRepository, never()).findById(1L);
    }

    @Test
    void consumeRejectsBlankTicket() {
        WebSocketTicketService service = service(60);

        ApiException ex = assertThrows(ApiException.class, () -> service.consume("  "));

        assertEquals("INVALID_TICKET", ex.getCode());
    }

    @Test
    void issueRejectsInactiveUser() {
        WebSocketTicketService service = service(60);
        User inactive = activeUser(1L);
        inactive.setStatus(UserStatus.SUSPENDED);

        ApiException ex = assertThrows(ApiException.class, () -> service.issue(inactive));

        assertEquals("USER_NOT_ACTIVE", ex.getCode());
    }

    private WebSocketTicketService service(long ttlSeconds) {
        return new WebSocketTicketService(jwtService, userRepository, ttlSeconds);
    }

    private User activeUser(Long id) {
        User user = new User();
        user.setId(id);
        user.setStatus(UserStatus.ACTIVE);
        return user;
    }
}
