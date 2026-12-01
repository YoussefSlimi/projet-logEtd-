package org.logetd.shared;

public enum PaymentStatus {
    PENDING,
    DECLARED,
    CONFIRMED,
    BLOCKED,
    /** Paiement en retard classé par l'administrateur : dossier conservé, plus traitable. */
    ARCHIVED,
    /** Paiement en retard clôturé par l'administrateur : décision finale. */
    CLOSED
}
