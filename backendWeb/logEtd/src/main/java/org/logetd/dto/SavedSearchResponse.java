package org.logetd.dto;

import java.time.Instant;

public record SavedSearchResponse(Long id,
                                  String name,
                                  SavedSearchCriteriaDTO criteria,
                                  Instant createdAt,
                                  long newListingCount) {
}
