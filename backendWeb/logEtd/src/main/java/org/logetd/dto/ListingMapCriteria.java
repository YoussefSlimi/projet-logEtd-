package org.logetd.dto;

import org.logetd.shared.GenderRule;

import java.time.LocalDate;

/** Critères identiques à la recherche, limités à une projection légère pour la carte. */
public record ListingMapCriteria(Double minLat,
                                 Double maxLat,
                                 Double minLng,
                                 Double maxLng,
                                 String city,
                                 String district,
                                 Long budgetMin,
                                 Long budgetMax,
                                 GenderRule genderRule,
                                 Boolean furnished,
                                 Boolean chargesIncluded,
                                 Boolean internetIncluded,
                                 LocalDate startDate,
                                 LocalDate endDate,
                                 int limit) {

    /** Constructeur historique conservé pour les appelants et tests existants. */
    public ListingMapCriteria(Double minLat, Double maxLat, Double minLng, Double maxLng, int limit) {
        this(minLat, maxLat, minLng, maxLng, null, null, null, null, null,
                null, null, null, null, null, limit);
    }
}
