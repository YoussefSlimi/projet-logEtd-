package org.logetd.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record SavedSearchRequest(
        @Size(max = 80) String name,
        @NotNull(message = "Les critères de recherche sont obligatoires.") @Valid SavedSearchCriteriaDTO criteria) {
}
