package org.logetd.security;

import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jws;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import org.logetd.shared.Role;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.SecretKey;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Date;
import java.util.HexFormat;

@Service
public class JwtService {

    private static final Logger log = LoggerFactory.getLogger(JwtService.class);

    private static final String TYPE_ACCESS = "access";
    private static final String TYPE_REFRESH = "refresh";
    /** Ticket WebSocket : jeton très court, à usage unique, jamais placé dans un access token. */
    private static final String TYPE_TICKET = "ticket";
    private static final String CLAIM_TYPE = "type";
    private static final String CLAIM_ROLE = "role";

    private final SecretKey key;
    private final long accessTokenTtlSeconds;
    private final long refreshTokenTtlSeconds;

    public JwtService(@Value("${app.jwt.secret:}") String secret,
                      @Value("${app.jwt.access-token-ttl-seconds}") long accessTokenTtlSeconds,
                      @Value("${app.jwt.refresh-token-ttl-seconds}") long refreshTokenTtlSeconds) {
        this.key = resolveKey(secret);
        this.accessTokenTtlSeconds = accessTokenTtlSeconds;
        this.refreshTokenTtlSeconds = refreshTokenTtlSeconds;
    }

    /**
     * Clé éphémère uniquement en l'absence de configuration : aucun secret n'est versionné
     * et les jetons délivrés avant un redémarrage sont invalidés. JWT_SECRET reste obligatoire
     * dès qu'il y a plusieurs instances ou une persistance des sessions.
     */
    private static SecretKey resolveKey(String secret) {
        if (secret == null || secret.isBlank()) {
            log.warn("app.jwt.secret est absent : clé JWT éphémère de développement générée. Définir JWT_SECRET avant le déploiement.");
            byte[] bytes = new byte[32];
            new SecureRandom().nextBytes(bytes);
            return new SecretKeySpec(bytes, "HmacSHA256");
        }
        return Keys.hmacShaKeyFor(Decoders.BASE64.decode(secret));
    }

    public String generateAccessToken(Long userId, Role role) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim(CLAIM_TYPE, TYPE_ACCESS)
                .claim(CLAIM_ROLE, role.name())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(accessTokenTtlSeconds)))
                .signWith(key)
                .compact();
    }

    public String generateRefreshToken(Long userId) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .claim(CLAIM_TYPE, TYPE_REFRESH)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(refreshTokenTtlSeconds)))
                .signWith(key)
                .compact();
    }

    /** Ticket signé court, lié à un identifiant unique consommé une seule fois par le service dédié. */
    public String generateWebSocketTicket(Long userId, String jti, long ttlSeconds) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(String.valueOf(userId))
                .id(jti)
                .claim(CLAIM_TYPE, TYPE_TICKET)
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plusSeconds(ttlSeconds)))
                .signWith(key)
                .compact();
    }

    /** Vérifie la signature et l'expiration. */
    public Jws<Claims> parse(String token) throws JwtException, IllegalArgumentException {
        return Jwts.parser().verifyWith(key).build().parseSignedClaims(token);
    }

    public Long extractUserId(Jws<Claims> claims) {
        return Long.valueOf(claims.getPayload().getSubject());
    }

    public boolean isAccessToken(Jws<Claims> claims) {
        return TYPE_ACCESS.equals(claims.getPayload().get(CLAIM_TYPE, String.class));
    }

    public boolean isRefreshToken(Jws<Claims> claims) {
        return TYPE_REFRESH.equals(claims.getPayload().get(CLAIM_TYPE, String.class));
    }

    public boolean isWebSocketTicket(Jws<Claims> claims) {
        return TYPE_TICKET.equals(claims.getPayload().get(CLAIM_TYPE, String.class));
    }

    public String extractTicketId(Jws<Claims> claims) {
        return claims.getPayload().getId();
    }

    public long getAccessTokenTtlSeconds() {
        return accessTokenTtlSeconds;
    }

    public Instant getRefreshTokenExpiresAt() {
        return Instant.now().plusSeconds(refreshTokenTtlSeconds);
    }

    /** On ne stocke jamais le refresh token en clair en base. */
    public String hash(String token) {
        try {
            byte[] digest = MessageDigest.getInstance("SHA-256")
                    .digest(token.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(digest);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException("SHA-256 indisponible", e);
        }
    }
}
