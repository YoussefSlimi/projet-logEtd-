package org.logetd.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/** Motif obligatoire d'une action de back-office (signalement ou paiement en retard). */
public record AdminActionRequest(
        @NotBlank(message = "Le motif de l'action est obligatoire.")
        @Size(max = 500, message = "Le motif ne doit pas dépasser 500 caractères.")
        String reason) {
}
