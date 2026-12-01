package org.logetd.dto;

import org.logetd.shared.GenderRule;

import java.time.LocalDate;

public record ListingSearchCriteria(String city,
                                    String district,
                                    Long budgetMin,
                                    Long budgetMax,
                                    GenderRule genderRule,
                                    Boolean furnished,
                                    Boolean chargesIncluded,
                                    Boolean internetIncluded,
                                    LocalDate startDate,
                                    LocalDate endDate,
                                    int page,
                                    int size,
                                    Double minLat,
                                    Double maxLat,
                                    Double minLng,
                                    Double maxLng,
                                    Long minListingId) {

    /** Constructeur historique avec bbox, conservé pour les contrôleurs et les tests existants. */
    public ListingSearchCriteria(String city, String district, Long budgetMin, Long budgetMax,
                                 GenderRule genderRule, Boolean furnished, Boolean chargesIncluded,
                                 Boolean internetIncluded, LocalDate startDate, LocalDate endDate,
                                 int page, int size, Double minLat, Double maxLat,
                                 Double minLng, Double maxLng) {
        this(city, district, budgetMin, budgetMax, genderRule, furnished, chargesIncluded,
                internetIncluded, startDate, endDate, page, size, minLat, maxLat, minLng, maxLng, null);
    }

    /** Constructeur historique (sans filtre géographique) conservé pour compatibilité. */
    public ListingSearchCriteria(String city, String district, Long budgetMin, Long budgetMax,
                                 GenderRule genderRule, Boolean furnished, Boolean chargesIncluded,
                                 Boolean internetIncluded, LocalDate startDate, LocalDate endDate,
                                 int page, int size) {
        this(city, district, budgetMin, budgetMax, genderRule, furnished, chargesIncluded,
                internetIncluded, startDate, endDate, page, size, null, null, null, null, null);
    }
}
