package org.logetd.service;

import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.logetd.domain.account.ContactRequest;
import org.logetd.domain.account.ContactRequestRepository;
import org.logetd.domain.account.Favorite;
import org.logetd.domain.account.FavoriteRepository;
import org.logetd.domain.account.SavedSearch;
import org.logetd.domain.account.SavedSearchRepository;
import org.logetd.domain.listing.Listing;
import org.logetd.domain.listing.ListingRepository;
import org.logetd.domain.user.User;
import org.logetd.dto.ContactRequestRequest;
import org.logetd.dto.FavoriteResponse;
import org.logetd.dto.ListingSearchCriteria;
import org.logetd.dto.ListingSearchResponse;
import org.logetd.dto.ListingSummaryDTO;
import org.logetd.dto.SavedSearchRequest;
import org.logetd.dto.SavedSearchResponse;
import org.logetd.shared.ApiException;
import org.logetd.shared.ListingStatus;
import org.logetd.shared.Role;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class AccountServiceTest {

    @Mock private FavoriteRepository favoriteRepository;
    @Mock private SavedSearchRepository savedSearchRepository;
    @Mock private ContactRequestRepository contactRequestRepository;
    @Mock private ListingRepository listingRepository;
    @Mock private ListingSearchService listingSearchService;
    @InjectMocks private AccountService accountService;

    private final User tenant = user(4L, Role.TENANT);
    private final User owner = user(2L, Role.OWNER);

    @Test
    void favoritesContainOnlyPublishedListingsWithRealSummaries() {
        Listing listing = publishedListing(10L);
        Favorite favorite = favorite(3L, listing);
        ListingSummaryDTO summary = summary(10L);
        when(favoriteRepository.findByUserIdAndListingStatusOrderByIdAsc(4L, ListingStatus.PUBLISHED))
                .thenReturn(List.of(favorite));
        when(listingSearchService.summary(10L)).thenReturn(summary);

        List<FavoriteResponse> result = accountService.favorites(tenant);

        assertEquals(1, result.size());
        assertEquals(10L, result.get(0).listingId());
        assertEquals(summary, result.get(0).listing());
        verify(favoriteRepository).findByUserIdAndListingStatusOrderByIdAsc(4L, ListingStatus.PUBLISHED);
    }

    @Test
    void addFavoriteReusesExistingFavoriteAndNeverSavesDuplicate() {
        Listing listing = publishedListing(10L);
        Favorite existing = favorite(3L, listing);
        when(listingRepository.findById(10L)).thenReturn(Optional.of(listing));
        when(favoriteRepository.findByUserIdAndListingId(4L, 10L)).thenReturn(Optional.of(existing));
        when(listingSearchService.summary(10L)).thenReturn(summary(10L));

        assertEquals(3L, accountService.addFavorite(tenant, 10L).id());
        verify(favoriteRepository, never()).save(any());
    }

    @Test
    void addFavoriteRejectsUnpublishedListing() {
        Listing draft = publishedListing(10L);
        draft.setStatus(ListingStatus.DRAFT);
        when(listingRepository.findById(10L)).thenReturn(Optional.of(draft));

        ApiException ex = assertThrows(ApiException.class, () -> accountService.addFavorite(tenant, 10L));

        assertEquals("LISTING_NOT_VISIBLE", ex.getCode());
        verify(favoriteRepository, never()).save(any());
    }

    @Test
    void saveSearchStoresActualMaximumPublishedIdAsThreshold() {
        SavedSearchRequest request = new SavedSearchRequest("Studio", new org.logetd.dto.SavedSearchCriteriaDTO(
                "Monastir", "Sidi El Hani", null, "450000", null, null, null, null, null, null,
                null, null, null, null));
        when(listingSearchService.search(any(ListingSearchCriteria.class)))
                .thenReturn(new ListingSearchResponse(List.of(), 0, 1, 0, 0));
        when(listingRepository.findMaxIdByStatus(ListingStatus.PUBLISHED)).thenReturn(27L);
        when(savedSearchRepository.save(any(SavedSearch.class))).thenAnswer(invocation -> {
            SavedSearch saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        SavedSearchResponse result = accountService.saveSearch(tenant, request);

        assertEquals("Studio", result.name());
        assertEquals("Monastir", result.criteria().city());
        assertEquals(0L, result.newListingCount());
        verify(savedSearchRepository).save(argThat(saved -> saved.getLastSeenListingId() == 27L
                && saved.getUser() == tenant && "450000".equals(saved.getBudgetMax())));
    }

    @Test
    void savedSearchesReportOnlyNewListingsPublishedAfterThreshold() {
        SavedSearch saved = savedSearch(1L, 27L);
        when(savedSearchRepository.findByUserIdOrderByIdAsc(4L)).thenReturn(List.of(saved));
        when(listingSearchService.search(argThat(criteria -> criteria.minListingId() != null
                && criteria.minListingId() == 27L)))
                .thenReturn(new ListingSearchResponse(List.of(), 0, 1, 3, 3));

        assertEquals(3L, accountService.savedSearches(tenant).get(0).newListingCount());
    }

    @Test
    void newListingsUseTheSavedThresholdAndCriteria() {
        SavedSearch saved = savedSearch(1L, 27L);
        when(savedSearchRepository.findById(1L)).thenReturn(Optional.of(saved));
        when(listingSearchService.search(any(ListingSearchCriteria.class)))
                .thenReturn(new ListingSearchResponse(List.of(summary(28L)), 0, 50, 1, 1));

        List<ListingSummaryDTO> result = accountService.newListings(tenant, 1L);

        assertEquals(28L, result.get(0).id());
        verify(listingSearchService).search(argThat(criteria -> criteria.city().equals("Monastir")
                && criteria.minListingId() == 27L && criteria.size() == 50));
    }

    @Test
    void newListingsRejectAnotherUsersSearch() {
        SavedSearch saved = savedSearch(1L, 27L);
        when(savedSearchRepository.findById(1L)).thenReturn(Optional.of(saved));

        ApiException ex = assertThrows(ApiException.class, () -> accountService.newListings(owner, 1L));

        assertEquals("SAVED_SEARCH_NOT_FOUND", ex.getCode());
        verify(listingSearchService, never()).search(any());
    }

    @Test
    void contactPersistsMessageOnPublishedListing() {
        Listing listing = publishedListing(10L);
        when(listingRepository.findById(10L)).thenReturn(Optional.of(listing));
        when(contactRequestRepository.save(any(ContactRequest.class))).thenAnswer(invocation -> {
            ContactRequest request = invocation.getArgument(0);
            request.setId(5L);
            return request;
        });

        var result = accountService.contact(tenant, 10L, new ContactRequestRequest("  Bonjour  "));

        assertEquals(5L, result.id());
        assertEquals(10L, result.listingId());
        assertEquals(4L, result.tenantId());
        assertEquals(2L, result.ownerId());
        assertEquals("Bonjour", result.message());
        assertEquals("SENT", result.status());
        verify(contactRequestRepository).save(argThat(request -> request.getTenant() == tenant
                && request.getListing() == listing && "Bonjour".equals(request.getMessage())));
    }

    @Test
    void contactRejectsEmptyMessageAndOwnListing() {
        assertThrows(ApiException.class, () -> accountService.contact(tenant, 10L, new ContactRequestRequest("  ")));
        verifyNoInteractions(listingRepository, contactRequestRepository);

        when(listingRepository.findById(10L)).thenReturn(Optional.of(publishedListing(10L)));
        ApiException ex = assertThrows(ApiException.class,
                () -> accountService.contact(owner, 10L, new ContactRequestRequest("Bonjour")));
        assertEquals("CONTACT_OWN_LISTING", ex.getCode());
        verify(contactRequestRepository, never()).save(any());
    }

    private User user(Long id, Role role) {
        User user = new User();
        user.setId(id);
        user.setRole(role);
        return user;
    }

    private Listing publishedListing(Long id) {
        Listing listing = new Listing();
        listing.setId(id);
        listing.setOwner(owner);
        listing.setStatus(ListingStatus.PUBLISHED);
        listing.setTitle("Studio campus Monastir");
        return listing;
    }

    private Favorite favorite(Long id, Listing listing) {
        Favorite favorite = new Favorite();
        favorite.setId(id);
        favorite.setUser(tenant);
        favorite.setListing(listing);
        return favorite;
    }

    private SavedSearch savedSearch(Long id, Long threshold) {
        SavedSearch saved = new SavedSearch();
        saved.setId(id);
        saved.setUser(tenant);
        saved.setName("Studio Monastir");
        saved.setCity("Monastir");
        saved.setLastSeenListingId(threshold);
        return saved;
    }

    private ListingSummaryDTO summary(Long id) {
        return new ListingSummaryDTO(id, "Studio campus Monastir", "Monastir", "Sidi El Hani",
                null, ListingStatus.PUBLISHED, "/api/v1/listings/10/photos/1", 415000L, List.of(),
                null, null);
    }
}
