package com.tomatolive.features;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface ReviewRepository extends JpaRepository<Review, String> {
    List<Review> findByRestaurantIdOrderByCreatedAtDesc(String restaurantId);
    boolean existsByOrderId(String orderId);
    List<Review> findByCustomerId(String customerId);
}
