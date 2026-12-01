package org.logetd.dto;

import org.logetd.domain.listing.ListingPhoto;

/** DTO de photo : seule une URL relative est exposée, jamais le chemin de stockage. */
public record PhotoResponse(Long id,
                            String url,
                            boolean exterior,
                            int sortOrder) {

    public static PhotoResponse from(ListingPhoto photo) {
        return new PhotoResponse(photo.getId(), url(photo), photo.isExterior(), photo.getSortOrder());
    }

    public static String url(ListingPhoto photo) {
        Long listingId = photo.getListing() == null ? null : photo.getListing().getId();
        if (listingId == null || photo.getId() == null) {
            return null;
        }
        return "/api/v1/listings/" + listingId + "/photos/" + photo.getId();
    }
}
