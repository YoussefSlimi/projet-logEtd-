package org.logetd.dto;

import org.logetd.domain.listing.Listing;
import org.logetd.shared.ListingStatus;

/** Vue back-office : l'adresse exacte et les coordonnées exactes sont visibles par l'administrateur. */
public record AdminListingResponse(Long id,
                                   String title,
                                   String city,
                                   String district,
                                   String exactAddress,
                                   Long ownerId,
                                   ListingStatus status,
                                   Double latitude,
                                   Double longitude) {

    /** Constructeur historique (sans coordonnées) conservé pour compatibilité. */
    public AdminListingResponse(Long id, String title, String city, String district,
                                String exactAddress, Long ownerId, ListingStatus status) {
        this(id, title, city, district, exactAddress, ownerId, status, null, null);
    }

    public static AdminListingResponse from(Listing listing) {
        return new AdminListingResponse(
                listing.getId(), listing.getTitle(), listing.getCity(), listing.getDistrict(),
                listing.getExactAddress(), listing.getOwner().getId(), listing.getStatus(),
                listing.getLatitude(), listing.getLongitude());
    }
}
