package org.logetd.dto;

import jakarta.validation.constraints.Size;

/** Les critères sont transmis tels quels par la recherche frontend, puis persistés en colonnes scalaires. */
public record SavedSearchCriteriaDTO(
        @Size(max = 80) String city,
        @Size(max = 80) String district,
        @Size(max = 30) String budgetMin,
        @Size(max = 30) String budgetMax,
        @Size(max = 20) String genderRule,
        @Size(max = 5) String furnished,
        @Size(max = 5) String chargesIncluded,
        @Size(max = 5) String internetIncluded,
        @Size(max = 10) String startDate,
        @Size(max = 10) String endDate,
        Double minLat,
        Double maxLat,
        Double minLng,
        Double maxLng) {
}
