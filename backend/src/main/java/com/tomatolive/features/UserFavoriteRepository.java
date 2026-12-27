package com.tomatolive.features;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserFavoriteRepository extends JpaRepository<UserFavorite, String> {
    List<UserFavorite> findByUserId(String userId);
    Optional<UserFavorite> findByUserIdAndRestaurantId(String userId, String restaurantId);
}
