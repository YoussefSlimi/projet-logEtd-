package org.logetd.shared;

/** Actions transverses consignées dans le journal d'audit. */
public enum AuditAction {
    MESSAGE_SENT,
    REPORT_CREATED,
    LISTING_SUSPENDED_BY_REPORT,
    LISTING_VALIDATED,
    LISTING_REFUSED,
    /** Signalement traité comme fondé par l'administrateur. */
    REPORT_RESOLVED,
    /** Signalement écarté comme infondé (statut métier REJECTED) par l'administrateur. */
    REPORT_DISMISSED,
    /** Paiement en retard classé par l'administrateur. */
    PAYMENT_ARCHIVED,
    /** Paiement en retard clôturé par l'administrateur. */
    PAYMENT_CLOSED
}
