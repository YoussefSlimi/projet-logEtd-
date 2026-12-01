package org.logetd.dto;

import java.time.Instant;

public record ContactRequestResponse(Long id,
                                     Long listingId,
                                     Long tenantId,
                                     Long ownerId,
                                     String message,
                                     String status,
                                     Instant createdAt) {
}
