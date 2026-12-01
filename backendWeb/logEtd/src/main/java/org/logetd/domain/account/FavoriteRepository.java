package org.logetd.domain.account;

import org.logetd.shared.ListingStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

public interface FavoriteRepository extends JpaRepository<Favorite, Long> {

    @Query("select f from Favorite f where f.user.id = :userId and f.listing.status = :status order by f.id asc")
    List<Favorite> findByUserIdAndListingStatusOrderByIdAsc(@Param("userId") Long userId,
                                                            @Param("status") ListingStatus status);

    Optional<Favorite> findByUserIdAndListingId(Long userId, Long listingId);
}
