package org.logetd.service;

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
import org.logetd.dto.ContactRequestResponse;
import org.logetd.dto.FavoriteResponse;
import org.logetd.dto.ListingSearchCriteria;
import org.logetd.dto.ListingSummaryDTO;
import org.logetd.dto.SavedSearchCriteriaDTO;
import org.logetd.dto.SavedSearchRequest;
import org.logetd.dto.SavedSearchResponse;
import org.logetd.shared.ApiErrorResponse;
import org.logetd.shared.ApiException;
import org.logetd.shared.GenderRule;
import org.logetd.shared.ListingStatus;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.List;
import java.util.Locale;
import java.util.Objects;

/** Favoris, recherches sauvegardées et demandes de contact liés au compte connecté. */
@Service
@Transactional
public class AccountService {

    private static final int NEW_LISTINGS_LIMIT = 50;

    private final FavoriteRepository favoriteRepository;
    private final SavedSearchRepository savedSearchRepository;
    private final ContactRequestRepository contactRequestRepository;
    private final ListingRepository listingRepository;
    private final ListingSearchService listingSearchService;

    public AccountService(FavoriteRepository favoriteRepository,
                          SavedSearchRepository savedSearchRepository,
                          ContactRequestRepository contactRequestRepository,
                          ListingRepository listingRepository,
                          ListingSearchService listingSearchService) {
        this.favoriteRepository = favoriteRepository;
        this.savedSearchRepository = savedSearchRepository;
        this.contactRequestRepository = contactRequestRepository;
        this.listingRepository = listingRepository;
        this.listingSearchService = listingSearchService;
    }

    @Transactional(readOnly = true)
    public List<FavoriteResponse> favorites(User user) {
        return favoriteRepository.findByUserIdAndListingStatusOrderByIdAsc(user.getId(), ListingStatus.PUBLISHED)
                .stream().map(this::toFavoriteResponse).toList();
    }

    public FavoriteResponse addFavorite(User user, Long listingId) {
        Listing listing = readableListing(listingId);
        return favoriteRepository.findByUserIdAndListingId(user.getId(), listing.getId())
                .map(this::toFavoriteResponse)
                .orElseGet(() -> {
                    Favorite favorite = new Favorite();
                    favorite.setUser(user);
                    favorite.setListing(listing);
                    return toFavoriteResponse(favoriteRepository.save(favorite));
                });
    }

    public void removeFavorite(User user, Long listingId) {
        Favorite favorite = favoriteRepository.findByUserIdAndListingId(user.getId(), listingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "FAVORITE_NOT_FOUND",
                        "Ce favori n'existe pas."));
        favoriteRepository.delete(favorite);
    }

    @Transactional(readOnly = true)
    public List<SavedSearchResponse> savedSearches(User user) {
        return savedSearchRepository.findByUserIdOrderByIdAsc(user.getId()).stream()
                .map(saved -> toSavedSearchResponse(saved, countNewListings(saved))).toList();
    }

    public SavedSearchResponse saveSearch(User user, SavedSearchRequest request) {
        if (request == null || request.criteria() == null) {
            throw invalid("INVALID_SAVED_SEARCH", "Les critères de recherche sont obligatoires.", "criteria");
        }
        SavedSearchCriteriaDTO criteria = request.criteria();
        // La validation de plage, de dates et de bbox est faite par le service de recherche existant.
        listingSearchService.search(toListingCriteria(criteria, 0, 1, 0L));

        SavedSearch saved = new SavedSearch();
        saved.setUser(user);
        saved.setName(request.name() == null || request.name().isBlank() ? null : request.name().trim());
        applyCriteria(saved, criteria);
        saved.setLastSeenListingId(listingRepository.findMaxIdByStatus(ListingStatus.PUBLISHED));
        SavedSearch stored = savedSearchRepository.save(saved);
        return toSavedSearchResponse(stored, 0L);
    }

    public void deleteSearch(User user, Long id) {
        savedSearchRepository.findById(id).filter(saved -> Objects.equals(saved.getUser().getId(), user.getId()))
                .ifPresentOrElse(savedSearchRepository::delete, () -> {
                    throw new ApiException(HttpStatus.NOT_FOUND, "SAVED_SEARCH_NOT_FOUND",
                            "Cette recherche sauvegardée n'existe pas.");
                });
    }

    @Transactional(readOnly = true)
    public List<ListingSummaryDTO> newListings(User user, Long id) {
        SavedSearch saved = savedSearchRepository.findById(id)
                .filter(item -> Objects.equals(item.getUser().getId(), user.getId()))
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "SAVED_SEARCH_NOT_FOUND",
                        "Cette recherche sauvegardée n'existe pas."));
        return listingSearchService.search(toListingCriteria(toCriteria(saved), 0, NEW_LISTINGS_LIMIT,
                saved.getLastSeenListingId())).content();
    }

    public ContactRequestResponse contact(User user, Long listingId, ContactRequestRequest request) {
        if (request == null || request.message() == null || request.message().isBlank()) {
            throw invalid("INVALID_CONTACT_MESSAGE", "Le message est obligatoire.", "message");
        }
        Listing listing = readableListing(listingId);
        if (Objects.equals(user.getId(), listing.getOwner().getId())) {
            throw new ApiException(HttpStatus.FORBIDDEN, "CONTACT_OWN_LISTING",
                    "Vous ne pouvez pas contacter votre propre annonce.");
        }
        ContactRequest contact = new ContactRequest();
        contact.setTenant(user);
        contact.setListing(listing);
        contact.setMessage(request.message().trim());
        return toContactResponse(contactRequestRepository.save(contact));
    }

    private Listing readableListing(Long listingId) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LISTING_NOT_FOUND",
                        "Annonce introuvable."));
        if (listing.getStatus() != ListingStatus.PUBLISHED) {
            throw new ApiException(HttpStatus.FORBIDDEN, "LISTING_NOT_VISIBLE",
                    "Cette annonce n'est pas visible.");
        }
        return listing;
    }

    private FavoriteResponse toFavoriteResponse(Favorite favorite) {
        return new FavoriteResponse(favorite.getId(), favorite.getListing().getId(),
                favorite.getCreatedAt(), listingSearchService.summary(favorite.getListing().getId()));
    }

    private SavedSearchResponse toSavedSearchResponse(SavedSearch saved, long newListingCount) {
        return new SavedSearchResponse(saved.getId(), saved.getName(), toCriteria(saved),
                saved.getCreatedAt(), newListingCount);
    }

    private long countNewListings(SavedSearch saved) {
        return listingSearchService.search(toListingCriteria(toCriteria(saved), 0, 1,
                saved.getLastSeenListingId())).totalElements();
    }

    private SavedSearchCriteriaDTO toCriteria(SavedSearch saved) {
        return new SavedSearchCriteriaDTO(saved.getCity(), saved.getDistrict(), saved.getBudgetMin(),
                saved.getBudgetMax(), saved.getGenderRule(), saved.getFurnished(),
                saved.getChargesIncluded(), saved.getInternetIncluded(), saved.getStartDate(),
                saved.getEndDate(), saved.getMinLat(), saved.getMaxLat(), saved.getMinLng(), saved.getMaxLng());
    }

    private void applyCriteria(SavedSearch saved, SavedSearchCriteriaDTO criteria) {
        saved.setCity(trimToNull(criteria.city(), 80));
        saved.setDistrict(trimToNull(criteria.district(), 80));
        saved.setBudgetMin(trimToNull(criteria.budgetMin(), 30));
        saved.setBudgetMax(trimToNull(criteria.budgetMax(), 30));
        saved.setGenderRule(trimToNull(criteria.genderRule(), 20));
        saved.setFurnished(trimToNull(criteria.furnished(), 5));
        saved.setChargesIncluded(trimToNull(criteria.chargesIncluded(), 5));
        saved.setInternetIncluded(trimToNull(criteria.internetIncluded(), 5));
        saved.setStartDate(trimToNull(criteria.startDate(), 10));
        saved.setEndDate(trimToNull(criteria.endDate(), 10));
        saved.setMinLat(criteria.minLat());
        saved.setMaxLat(criteria.maxLat());
        saved.setMinLng(criteria.minLng());
        saved.setMaxLng(criteria.maxLng());
    }

    private ListingSearchCriteria toListingCriteria(SavedSearchCriteriaDTO criteria, int page, int size,
                                                    Long minListingId) {
        return new ListingSearchCriteria(
                trimToNull(criteria.city(), 80),
                trimToNull(criteria.district(), 80),
                longValue(criteria.budgetMin(), "budgetMin"),
                longValue(criteria.budgetMax(), "budgetMax"),
                genderValue(criteria.genderRule()),
                booleanValue(criteria.furnished(), "furnished"),
                booleanValue(criteria.chargesIncluded(), "chargesIncluded"),
                booleanValue(criteria.internetIncluded(), "internetIncluded"),
                dateValue(criteria.startDate(), "startDate"),
                dateValue(criteria.endDate(), "endDate"),
                page, size,
                criteria.minLat(), criteria.maxLat(), criteria.minLng(), criteria.maxLng(),
                minListingId);
    }

    private String trimToNull(String value, int maxLength) {
        if (value == null || value.isBlank()) return null;
        String trimmed = value.trim();
        if (trimmed.length() > maxLength) {
            throw invalid("INVALID_SAVED_SEARCH", "Un critère dépasse la longueur autorisée.", "criteria");
        }
        return trimmed;
    }

    private Long longValue(String value, String field) {
        if (value == null || value.isBlank()) return null;
        try {
            return Long.valueOf(value.trim());
        } catch (NumberFormatException exception) {
            throw invalid("INVALID_SAVED_SEARCH", "Ce critère doit être un entier.", field);
        }
    }

    private Boolean booleanValue(String value, String field) {
        if (value == null || value.isBlank()) return null;
        if ("true".equalsIgnoreCase(value.trim())) return Boolean.TRUE;
        if ("false".equalsIgnoreCase(value.trim())) return Boolean.FALSE;
        throw invalid("INVALID_SAVED_SEARCH", "Ce critère doit être vrai ou faux.", field);
    }

    private GenderRule genderValue(String value) {
        if (value == null || value.isBlank()) return null;
        try {
            return GenderRule.valueOf(value.trim().toUpperCase(Locale.ROOT));
        } catch (IllegalArgumentException exception) {
            throw invalid("INVALID_SAVED_SEARCH", "Règle de genre inconnue.", "genderRule");
        }
    }

    private LocalDate dateValue(String value, String field) {
        if (value == null || value.isBlank()) return null;
        try {
            return LocalDate.parse(value.trim());
        } catch (DateTimeParseException exception) {
            throw invalid("INVALID_SAVED_SEARCH", "Date invalide.", field);
        }
    }

    private ContactRequestResponse toContactResponse(ContactRequest contact) {
        return new ContactRequestResponse(contact.getId(), contact.getListing().getId(),
                contact.getTenant().getId(), contact.getListing().getOwner().getId(),
                contact.getMessage(), contact.getStatus(), contact.getCreatedAt());
    }

    private ApiException invalid(String code, String message, String field) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message,
                List.of(new ApiErrorResponse.FieldIssue(field, "valeur invalide")));
    }
}
