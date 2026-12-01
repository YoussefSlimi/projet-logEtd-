package org.logetd.controller;

import jakarta.validation.Valid;
import org.logetd.domain.user.User;
import org.logetd.dto.ContactRequestRequest;
import org.logetd.dto.ContactRequestResponse;
import org.logetd.dto.FavoriteIdRequest;
import org.logetd.dto.FavoriteResponse;
import org.logetd.dto.ListingSummaryDTO;
import org.logetd.dto.SavedSearchRequest;
import org.logetd.dto.SavedSearchResponse;
import org.logetd.service.AccountService;
import org.logetd.shared.ApiException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/** Actions tardives du compte : favoris, recherches sauvegardées et contact depuis une annonce. */
@RestController
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping("/api/v1/me/favorites")
    public List<FavoriteResponse> favorites(Authentication authentication) {
        return accountService.favorites(currentUser(authentication));
    }

    @PostMapping("/api/v1/me/favorites")
    public ResponseEntity<FavoriteResponse> addFavorite(@Valid @RequestBody FavoriteIdRequest request,
                                                        Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.addFavorite(currentUser(authentication), request.listingId()));
    }

    @DeleteMapping("/api/v1/me/favorites/{listingId}")
    public ResponseEntity<Void> removeFavorite(@PathVariable Long listingId,
                                               Authentication authentication) {
        accountService.removeFavorite(currentUser(authentication), listingId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/v1/me/saved-searches")
    public List<SavedSearchResponse> savedSearches(Authentication authentication) {
        return accountService.savedSearches(currentUser(authentication));
    }

    @PostMapping("/api/v1/me/saved-searches")
    public ResponseEntity<SavedSearchResponse> saveSearch(@Valid @RequestBody SavedSearchRequest request,
                                                          Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.saveSearch(currentUser(authentication), request));
    }

    @DeleteMapping("/api/v1/me/saved-searches/{id}")
    public ResponseEntity<Void> deleteSearch(@PathVariable Long id, Authentication authentication) {
        accountService.deleteSearch(currentUser(authentication), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/api/v1/me/saved-searches/{id}/new-listings")
    public List<ListingSummaryDTO> newListings(@PathVariable Long id, Authentication authentication) {
        return accountService.newListings(currentUser(authentication), id);
    }

    @PostMapping("/api/v1/listings/{id}/contact")
    public ResponseEntity<ContactRequestResponse> contact(@PathVariable Long id,
                                                          @Valid @RequestBody ContactRequestRequest request,
                                                          Authentication authentication) {
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(accountService.contact(currentUser(authentication), id, request));
    }

    private User currentUser(Authentication authentication) {
        if (authentication != null && authentication.getPrincipal() instanceof User user) {
            return user;
        }
        throw new ApiException(HttpStatus.UNAUTHORIZED, "UNAUTHENTICATED", "Authentification requise.");
    }
}
