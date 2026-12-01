package org.logetd.dto;

/**
 * Projection légère pour la carte : jamais d'adresse exacte, jamais de chemin de fichier,
 * jamais de coordonnée exacte (déjà arrondie par le service).
 */
public record MapListingResponse(Long id,
                                 String title,
                                 Double latitude,
                                 Double longitude,
                                 String city,
                                 String district,
                                 String photoUrl,
                                 Long monthlyCostFromMillimes) {
}
