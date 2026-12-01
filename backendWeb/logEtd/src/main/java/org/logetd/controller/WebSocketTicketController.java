package org.logetd.controller;

import org.logetd.domain.user.User;
import org.logetd.dto.WebSocketTicketResponse;
import org.logetd.service.WebSocketTicketService;
import org.logetd.shared.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Délivre le ticket court utilisé à la place du JWT dans l'URL du WebSocket (ARR-06). */
@RestController
@RequestMapping("/api/v1/ws")
public class WebSocketTicketController {

    private final WebSocketTicketService ticketService;

    public WebSocketTicketController(WebSocketTicketService ticketService) {
        this.ticketService = ticketService;
    }

    @PostMapping("/ticket")
    @ResponseStatus(HttpStatus.OK)
    public WebSocketTicketResponse ticket(Authentication authentication) {
        if (authentication == null || !(authentication.getPrincipal() instanceof User user)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED",
                    "Authentification requise.");
        }
        return ticketService.issue(user);
    }
}
