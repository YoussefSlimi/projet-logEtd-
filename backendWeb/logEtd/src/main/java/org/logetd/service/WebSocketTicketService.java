package org.logetd.service;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import org.logetd.domain.user.User;
import org.logetd.domain.user.UserRepository;
import org.logetd.dto.WebSocketTicketResponse;
import org.logetd.security.JwtService;
import org.logetd.shared.ApiException;
import org.logetd.shared.UserStatus;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

import java.time.Instant;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ConcurrentMap;

/**
 * Tickets de handshake WebSocket : aucun JWT n'apparaît dans l'URL. Un ticket est signé avec la
 * clé JWT existante, expire rapidement et est consommé atomiquement une seule fois. Le registre
 * des identifiants consommés reste en mémoire : un ticket délivré par une autre instance (ou avant
 * un redémarrage) est donc refusé, ce qui est acceptable pour le fonctionnement local monoinstance.
 */
@Service
public class WebSocketTicketService {

    public static final String INVALID_TICKET = "INVALID_TICKET";

    private final JwtService jwtService;
    private final UserRepository userRepository;
    private final long ttlSeconds;
    private final ConcurrentMap<String, Instant> issued = new ConcurrentHashMap<>();

    public WebSocketTicketService(JwtService jwtService,
                                  UserRepository userRepository,
                                  @Value("${app.websocket.ticket-ttl-seconds:60}") long ttlSeconds) {
        this.jwtService = jwtService;
        this.userRepository = userRepository;
        this.ttlSeconds = ttlSeconds;
    }

    /** À appeler depuis un endpoint authentifié : l'utilisateur courant doit être ACTIVE. */
    public WebSocketTicketResponse issue(User user) {
        if (user == null || user.getStatus() != UserStatus.ACTIVE) {
            throw new ApiException(HttpStatus.FORBIDDEN, "USER_NOT_ACTIVE",
                    "Compte introuvable ou inactif.");
        }
        purgeExpired();
        String jti = UUID.randomUUID().toString();
        Instant expiresAt = Instant.now().plusSeconds(ttlSeconds);
        String ticket = jwtService.generateWebSocketTicket(user.getId(), jti, ttlSeconds);
        issued.put(jti, expiresAt);
        return new WebSocketTicketResponse(ticket, expiresAt);
    }

    /**
     * Consomme le ticket au handshake. Une seule session peut l'utiliser : le jti est retiré
     * atomiquement du registre avant toute résolution d'utilisateur.
     */
    public User consume(String ticket) {
        if (ticket == null || ticket.isBlank()) {
            throw invalid();
        }
        purgeExpired();
        Jws<Claims> claims;
        String jti;
        Long userId;
        try {
            claims = jwtService.parse(ticket);
            if (!jwtService.isWebSocketTicket(claims)) {
                throw invalid();
            }
            jti = jwtService.extractTicketId(claims);
            userId = jwtService.extractUserId(claims);
        } catch (JwtException | IllegalArgumentException ex) {
            throw invalid();
        }
        if (jti == null || userId == null) {
            throw invalid();
        }
        Instant expiry = issued.remove(jti);
        if (expiry == null || !expiry.isAfter(Instant.now())) {
            throw invalid();
        }
        User user = userRepository.findById(userId)
                .filter(candidate -> candidate.getStatus() == UserStatus.ACTIVE)
                .orElse(null);
        if (user == null) {
            throw invalid();
        }
        return user;
    }

    private void purgeExpired() {
        Instant now = Instant.now();
        issued.entrySet().removeIf(entry -> !entry.getValue().isAfter(now));
    }

    private ApiException invalid() {
        return new ApiException(HttpStatus.UNAUTHORIZED, INVALID_TICKET,
                "Ticket WebSocket invalide, expiré ou déjà utilisé.");
    }
}
