package org.logetd.domain.listing;

import org.logetd.shared.ListingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface ListingRepository extends JpaRepository<Listing, Long>, JpaSpecificationExecutor<Listing> {

    long countByOwnerId(Long ownerId);

    /** Espace propriétaire : toutes ses annonces, quel que soit leur statut, les plus récentes d'abord. */
    List<Listing> findByOwnerIdOrderByIdDesc(Long ownerId);

    /** File d'attente du back-office : annonces soumises à validation. */
    List<Listing> findByStatusOrderByIdAsc(ListingStatus status);

    /** Dernier identifiant publié : base réelle pour détecter les nouveaux biens d'une recherche sauvegardée. */
    @Query("select coalesce(max(l.id), 0) from Listing l where l.status = :status")
    Long findMaxIdByStatus(@Param("status") ListingStatus status);
}
