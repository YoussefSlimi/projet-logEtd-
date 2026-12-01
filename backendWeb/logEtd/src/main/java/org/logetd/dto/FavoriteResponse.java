package org.logetd.dto;

import java.time.Instant;

public record FavoriteResponse(Long id,
                               Long listingId,
                               Instant createdAt,
                               ListingSummaryDTO listing) {
}
