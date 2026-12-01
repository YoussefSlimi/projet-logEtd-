package org.logetd.service;

import jakarta.persistence.criteria.CriteriaBuilder;
import jakarta.persistence.criteria.Join;
import jakarta.persistence.criteria.Predicate;
import jakarta.persistence.criteria.Root;
import org.logetd.domain.booking.BookingRepository;
import org.logetd.shared.BookingStatus;
import org.logetd.domain.listing.Listing;
import org.logetd.domain.listing.ListingPhoto;
import org.logetd.domain.listing.ListingPhotoRepository;
import org.logetd.domain.listing.ListingRepository;
import org.logetd.domain.listing.Place;
import org.logetd.domain.listing.PlaceRepository;
import org.logetd.dto.ListingMapCriteria;
import org.logetd.dto.ListingSearchCriteria;
import org.logetd.dto.ListingSearchResponse;
import org.logetd.dto.ListingSummaryDTO;
import org.logetd.dto.MapListingResponse;
import org.logetd.dto.PhotoResponse;
import org.logetd.dto.PlaceSummaryDTO;
import org.logetd.shared.Coordinates;
import org.logetd.shared.ApiErrorResponse;
import org.logetd.shared.ApiException;
import org.logetd.shared.ListingStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.stream.Collectors;

@Service
@Transactional(readOnly = true)
public class ListingSearchService {

    public static final int MAX_PAGE_SIZE = 50;
    public static final int DEFAULT_PAGE_SIZE = 20;
    private static final List<BookingStatus> ACTIVE_BOOKING_STATUSES = List.of(
            BookingStatus.ACCEPTED, BookingStatus.DEPOSIT_PENDING,
            BookingStatus.CONFIRMED, BookingStatus.IN_PROGRESS);

    private final ListingRepository listingRepository;
    private final PlaceRepository placeRepository;
    private final ListingPhotoRepository listingPhotoRepository;
    private final BookingRepository bookingRepository;

    public ListingSearchService(ListingRepository listingRepository,
                                PlaceRepository placeRepository,
                                ListingPhotoRepository listingPhotoRepository,
                                BookingRepository bookingRepository) {
        this.listingRepository = listingRepository;
        this.placeRepository = placeRepository;
        this.listingPhotoRepository = listingPhotoRepository;
        this.bookingRepository = bookingRepository;
    }

    public ListingSearchResponse search(ListingSearchCriteria criteria) {
        validate(criteria);
        Pageable pageable = PageRequest.of(criteria.page(), criteria.size(), Sort.by("id").ascending());
        Page<Listing> page = listingRepository.findAll(buildSpecification(criteria), pageable);

        List<Listing> listings = page.getContent();
        if (listings.isEmpty()) {
            return new ListingSearchResponse(List.of(), criteria.page(), criteria.size(),
                    page.getTotalElements(), page.getTotalPages());
        }
        List<Long> listingIds = listings.stream().map(Listing::getId).toList();

        Map<Long, List<Place>> placesByListing = placeRepository
                .findByListingIdInOrderByListingIdAscIdAsc(listingIds).stream()
                .collect(Collectors.groupingBy(place -> place.getListing().getId()));

        Set<Long> bookedPlaceIds = criteria.startDate() != null && criteria.endDate() != null
                ? bookingRepository.findBookedPlaceIds(criteria.startDate(), criteria.endDate(),
                        ACTIVE_BOOKING_STATUSES)
                : Set.of();

        Map<Long, String> firstPhotoByListing = new LinkedHashMap<>();
        listingPhotoRepository.findByListingIdInOrderBySortOrderAsc(listingIds).forEach(photo ->
                firstPhotoByListing.putIfAbsent(photo.getListing().getId(), PhotoResponse.url(photo)));

        boolean periodRequested = criteria.startDate() != null;
        List<ListingSummaryDTO> content = new ArrayList<>();
        for (Listing listing : listings) {
            List<PlaceSummaryDTO> availablePlaces = placesByListing
                    .getOrDefault(listing.getId(), List.of()).stream()
                    .filter(place -> !bookedPlaceIds.contains(place.getId()))
                    .map(this::summarize)
                    .toList();
            if (periodRequested && availablePlaces.isEmpty()) {
                continue;
            }
            Long cheapest = availablePlaces.stream()
                    .map(PlaceSummaryDTO::realMonthlyCostMillimes)
                    .min(Long::compareTo)
                    .orElse(null);
            content.add(new ListingSummaryDTO(
                    listing.getId(), listing.getTitle(), listing.getCity(), listing.getDistrict(),
                    listing.getGenderRule(), listing.getStatus(),
                    firstPhotoByListing.get(listing.getId()), cheapest, availablePlaces,
                    Coordinates.roundPublic(listing.getLatitude()),
                    Coordinates.roundPublic(listing.getLongitude())));
        }

        return new ListingSearchResponse(content, criteria.page(), criteria.size(),
                page.getTotalElements(), page.getTotalPages());
    }

    /** Résumé d'une annonce déjà chargée, utilisé par les favoris sans exposer d'adresse exacte. */
    @Transactional(readOnly = true)
    public ListingSummaryDTO summary(Long listingId) {
        Listing listing = listingRepository.findById(listingId)
                .orElseThrow(() -> new ApiException(HttpStatus.NOT_FOUND, "LISTING_NOT_FOUND",
                        "Annonce introuvable."));
        List<PlaceSummaryDTO> places = placeRepository.findByListingIdOrderByIdAsc(listingId).stream()
                .map(this::summarize).toList();
        String photoUrl = listingPhotoRepository.findByListingIdOrderBySortOrderAsc(listingId).stream()
                .findFirst().map(PhotoResponse::url).orElse(null);
        Long cheapest = places.stream().map(PlaceSummaryDTO::realMonthlyCostMillimes)
                .min(Long::compareTo).orElse(null);
        return new ListingSummaryDTO(
                listing.getId(), listing.getTitle(), listing.getCity(), listing.getDistrict(),
                listing.getGenderRule(), listing.getStatus(), photoUrl, cheapest, places,
                Coordinates.roundPublic(listing.getLatitude()), Coordinates.roundPublic(listing.getLongitude()));
    }

    /** Points de la carte : uniquement des annonces PUBLISHED correctement localisées. */
    public List<MapListingResponse> map(ListingMapCriteria criteria) {
        validateMap(criteria);
        Pageable pageable = PageRequest.of(0, criteria.limit(), Sort.by("id").ascending());
        List<Listing> listings = listingRepository.findAll(mapSpecification(criteria), pageable).getContent();
        if (listings.isEmpty()) {
            return List.of();
        }

        List<Long> listingIds = listings.stream().map(Listing::getId).toList();
        Map<Long, List<Place>> placesByListing = placeRepository
                .findByListingIdInOrderByListingIdAscIdAsc(listingIds).stream()
                .collect(Collectors.groupingBy(place -> place.getListing().getId()));
        Map<Long, String> firstPhotoByListing = new LinkedHashMap<>();
        listingPhotoRepository.findByListingIdInOrderBySortOrderAsc(listingIds).forEach(photo ->
                firstPhotoByListing.putIfAbsent(photo.getListing().getId(), PhotoResponse.url(photo)));

        Set<Long> bookedPlaceIds = criteria.startDate() != null
                ? bookingRepository.findBookedPlaceIds(criteria.startDate(), criteria.endDate(),
                        ACTIVE_BOOKING_STATUSES)
                : Set.of();

        return listings.stream().map(listing -> {
            List<Place> availablePlaces = placesByListing.getOrDefault(listing.getId(), List.of()).stream()
                    .filter(place -> !bookedPlaceIds.contains(place.getId()))
                    .toList();
            if (criteria.startDate() != null && availablePlaces.isEmpty()) return null;
            return new MapListingResponse(
                    listing.getId(), listing.getTitle(),
                    Coordinates.roundPublic(listing.getLatitude()),
                    Coordinates.roundPublic(listing.getLongitude()),
                    listing.getCity(), listing.getDistrict(),
                    firstPhotoByListing.get(listing.getId()), cheapestCost(availablePlaces));
        }).filter(java.util.Objects::nonNull).toList();
    }

    private Long cheapestCost(List<Place> places) {
        return places.stream().map(this::summarize).map(PlaceSummaryDTO::realMonthlyCostMillimes)
                .min(Long::compareTo).orElse(null);
    }

    private Specification<Listing> mapSpecification(ListingMapCriteria criteria) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("status"), ListingStatus.PUBLISHED));
            predicates.add(cb.isNotNull(root.get("latitude")));
            predicates.add(cb.isNotNull(root.get("longitude")));
            if (hasText(criteria.city())) {
                predicates.add(cb.equal(cb.lower(root.get("city")), criteria.city().toLowerCase(Locale.ROOT)));
            }
            if (hasText(criteria.district())) {
                predicates.add(cb.like(cb.lower(root.get("district")),
                        "%" + criteria.district().toLowerCase(Locale.ROOT) + "%"));
            }
            if (criteria.genderRule() != null) predicates.add(cb.equal(root.get("genderRule"), criteria.genderRule()));
            if (criteria.furnished() != null) predicates.add(cb.equal(root.get("furnished"), criteria.furnished()));
            if (criteria.chargesIncluded() != null) predicates.add(cb.equal(root.get("chargesIncluded"), criteria.chargesIncluded()));
            if (criteria.internetIncluded() != null) predicates.add(cb.equal(root.get("internetIncluded"), criteria.internetIncluded()));
            addBoundingBox(predicates, root, cb, criteria.minLat(), criteria.maxLat(),
                    criteria.minLng(), criteria.maxLng());
            if (criteria.budgetMin() != null || criteria.budgetMax() != null) {
                Join<Listing, Place> places = root.join("places");
                if (criteria.budgetMin() != null) predicates.add(cb.ge(places.get("monthlyRentMillimes"), criteria.budgetMin()));
                if (criteria.budgetMax() != null) predicates.add(cb.le(places.get("monthlyRentMillimes"), criteria.budgetMax()));
                query.distinct(true);
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private void validateMap(ListingMapCriteria criteria) {
        if (criteria.limit() < 1 || criteria.limit() > 500) {
            throw badRequest("INVALID_MAP_LIMIT", "La limite de la carte doit être entre 1 et 500.",
                    "limit", "1..500");
        }
        validateBounds(criteria.minLat(), criteria.maxLat(), "Lat",
                -90.0, 90.0, "INVALID_LATITUDE_RANGE");
        validateBounds(criteria.minLng(), criteria.maxLng(), "Lng",
                -180.0, 180.0, "INVALID_LONGITUDE_RANGE");
        if (criteria.budgetMin() != null && criteria.budgetMin() < 0
                || criteria.budgetMax() != null && criteria.budgetMax() < 0
                || criteria.budgetMin() != null && criteria.budgetMax() != null
                && criteria.budgetMin() > criteria.budgetMax()) {
            throw badRequest("INVALID_BUDGET_RANGE", "Les bornes de budget sont invalides.",
                    "budgetMin", "0 <= budgetMin <= budgetMax");
        }
        boolean hasStart = criteria.startDate() != null;
        boolean hasEnd = criteria.endDate() != null;
        if (hasStart != hasEnd || hasStart && criteria.endDate().isBefore(criteria.startDate())) {
            throw badRequest("INVALID_PERIOD", "Les dates de début et de fin sont invalides.",
                    "startDate", "startDate et endDate requis dans le bon ordre");
        }
    }

    private PlaceSummaryDTO summarize(Place place) {
        long rent = nz(place.getMonthlyRentMillimes());
        long charges = nz(place.getChargesMillimes());
        long estimates = place.getEstimationsMillimes() == null ? 0L : place.getEstimationsMillimes();
        return new PlaceSummaryDTO(place.getId(), place.getLabel(), rent, charges, estimates,
                rent + charges + estimates);
    }

    private Specification<Listing> buildSpecification(ListingSearchCriteria criteria) {
        return (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            // Depuis l'Étape 7, seules les annonces validées par l'admin sont visibles.
            predicates.add(cb.equal(root.get("status"), ListingStatus.PUBLISHED));
            // Les recherches sauvegardées ne renvoient que les annonces parues après leur création.
            if (criteria.minListingId() != null) {
                predicates.add(cb.greaterThan(root.get("id"), criteria.minListingId()));
            }

            if (hasText(criteria.city())) {
                predicates.add(cb.equal(cb.lower(root.get("city")), criteria.city().toLowerCase(Locale.ROOT)));
            }
            if (hasText(criteria.district())) {
                predicates.add(cb.like(cb.lower(root.get("district")),
                        "%" + criteria.district().toLowerCase(Locale.ROOT) + "%"));
            }
            if (criteria.genderRule() != null) {
                predicates.add(cb.equal(root.get("genderRule"), criteria.genderRule()));
            }
            if (criteria.furnished() != null) {
                predicates.add(cb.equal(root.get("furnished"), criteria.furnished()));
            }
            if (criteria.chargesIncluded() != null) {
                predicates.add(cb.equal(root.get("chargesIncluded"), criteria.chargesIncluded()));
            }
            if (criteria.internetIncluded() != null) {
                predicates.add(cb.equal(root.get("internetIncluded"), criteria.internetIncluded()));
            }
            addBoundingBox(predicates, root, cb, criteria.minLat(), criteria.maxLat(),
                    criteria.minLng(), criteria.maxLng());
            if (criteria.budgetMin() != null || criteria.budgetMax() != null) {
                Join<Listing, Place> places = root.join("places");
                if (criteria.budgetMin() != null) {
                    predicates.add(cb.ge(places.get("monthlyRentMillimes"), criteria.budgetMin()));
                }
                if (criteria.budgetMax() != null) {
                    predicates.add(cb.le(places.get("monthlyRentMillimes"), criteria.budgetMax()));
                }
                query.distinct(true);
            }
            return cb.and(predicates.toArray(Predicate[]::new));
        };
    }

    private void validate(ListingSearchCriteria criteria) {
        if (criteria.page() < 0) {
            throw badRequest("INVALID_PAGE", "La page doit être positive ou nulle.", "page", ">= 0");
        }
        if (criteria.size() > MAX_PAGE_SIZE) {
            throw badRequest("PAGE_SIZE_TOO_LARGE", "La taille de page ne peut pas dépasser 50.",
                    "size", "<= 50");
        }
        if (criteria.size() < 1) {
            throw badRequest("INVALID_PAGE_SIZE", "La taille de page doit être au moins 1.", "size", ">= 1");
        }
        if (criteria.budgetMin() != null && criteria.budgetMax() != null
                && criteria.budgetMin() > criteria.budgetMax()) {
            throw badRequest("INVALID_BUDGET_RANGE", "budgetMin ne peut pas dépasser budgetMax.",
                    "budgetMin", "<= budgetMax");
        }
        boolean hasStart = criteria.startDate() != null;
        boolean hasEnd = criteria.endDate() != null;
        if (hasStart != hasEnd) {
            throw badRequest("INVALID_PERIOD", "startDate et endDate doivent être fournis ensemble.",
                    "startDate", "endDate requis");
        }
        if (hasStart && criteria.endDate().isBefore(criteria.startDate())) {
            throw badRequest("INVALID_PERIOD", "La date de fin doit suivre la date de début.",
                    "endDate", ">= startDate");
        }
        validateBounds(criteria.minLat(), criteria.maxLat(), "Lat", -90.0, 90.0,
                "INVALID_LATITUDE_RANGE");
        validateBounds(criteria.minLng(), criteria.maxLng(), "Lng", -180.0, 180.0,
                "INVALID_LONGITUDE_RANGE");
    }

    private void addBoundingBox(List<Predicate> predicates, Root<Listing> root, CriteriaBuilder cb,
                                Double minLat, Double maxLat, Double minLng, Double maxLng) {
        if (minLat != null) {
            predicates.add(cb.ge(root.get("latitude"), minLat));
        }
        if (maxLat != null) {
            predicates.add(cb.le(root.get("latitude"), maxLat));
        }
        if (minLng != null) {
            predicates.add(cb.ge(root.get("longitude"), minLng));
        }
        if (maxLng != null) {
            predicates.add(cb.le(root.get("longitude"), maxLng));
        }
    }

    private void validateBounds(Double min, Double max, String suffix, double low, double high,
                                String code) {
        if (min != null && (min < low || min > high)) {
            throw badRequest(code, "Latitude/longitude hors bornes.", "min" + suffix, low + ".." + high);
        }
        if (max != null && (max < low || max > high)) {
            throw badRequest(code, "Latitude/longitude hors bornes.", "max" + suffix, low + ".." + high);
        }
        if (min != null && max != null && min > max) {
            throw badRequest(code, "La borne minimale ne peut pas dépasser la borne maximale.",
                    "min" + suffix, "<= max" + suffix);
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private long nz(Long value) {
        return value == null ? 0L : value;
    }

    private ApiException badRequest(String code, String message, String field, String issue) {
        return new ApiException(HttpStatus.BAD_REQUEST, code, message,
                List.of(new ApiErrorResponse.FieldIssue(field, issue)));
    }
}
