package org.logetd.controller;

import jakarta.validation.Valid;
import org.logetd.domain.user.User;
import org.logetd.dto.BookingPageResponse;
import org.logetd.dto.BookingRequest;
import org.logetd.dto.BookingResponse;
import org.logetd.service.BookingService;
import org.logetd.shared.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/bookings")
public class BookingController {

    private final BookingService bookingService;

    public BookingController(BookingService bookingService) {
        this.bookingService = bookingService;
    }

    @GetMapping
    public BookingPageResponse list(@RequestParam(defaultValue = "0") int page,
                                    @RequestParam(defaultValue = "20") int size,
                                    Authentication authentication) {
        return bookingService.list(currentUser(authentication), page, size);
    }

    @PostMapping
    public ResponseEntity<BookingResponse> request(@Valid @RequestBody BookingRequest request,
                                                   Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(bookingService.request(currentUser(authentication), request));
    }

    @PostMapping("/{id}/accept")
    public BookingResponse accept(@PathVariable Long id, Authentication authentication) {
        return bookingService.accept(currentUser(authentication), id);
    }

    @PostMapping("/{id}/deposit-pending")
    public BookingResponse markDepositPending(@PathVariable Long id, Authentication authentication) {
        return bookingService.markDepositPending(currentUser(authentication), id);
    }

    @PostMapping("/{id}/confirm")
    public BookingResponse confirmDeposit(@PathVariable Long id, Authentication authentication) {
        return bookingService.confirmDeposit(currentUser(authentication), id);
    }

    private User currentUser(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof User user) {
            return user;
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Authentification requise.");
    }
}
