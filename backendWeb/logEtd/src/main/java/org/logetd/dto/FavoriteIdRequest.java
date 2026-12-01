package org.logetd.dto;

import jakarta.validation.constraints.NotNull;

public record FavoriteIdRequest(@NotNull(message = "L'identifiant de l'annonce est obligatoire.") Long listingId) {
}
