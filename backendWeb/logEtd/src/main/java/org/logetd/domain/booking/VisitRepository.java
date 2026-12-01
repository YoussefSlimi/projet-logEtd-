package org.logetd.domain.booking;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface VisitRepository extends JpaRepository<Visit, Long> {

    /** Visites demandées par un étudiant, triées du plus ancien au plus récent. */
    Page<Visit> findByTenantIdOrderByIdAsc(Long tenantId, Pageable pageable);

    /** Visites portant sur les annonces d'un propriétaire. */
    @Query("select v from Visit v where v.listing.owner.id = :ownerId")
    Page<Visit> findByListingOwnerIdOrderByIdAsc(@Param("ownerId") Long ownerId, Pageable pageable);
}
