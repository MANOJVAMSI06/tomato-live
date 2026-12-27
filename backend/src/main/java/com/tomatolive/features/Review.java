package com.tomatolive.features;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "reviews")
public class Review {
    @Id @Column(length = 36) private String id;
    @Column(name = "order_id", nullable = false, unique = true, length = 36) private String orderId;
    @Column(name = "customer_id", nullable = false, length = 36) private String customerId;
    @Column(name = "restaurant_id", nullable = false, length = 36) private String restaurantId;
    @Column(name = "rider_id", length = 36) private String riderId;
    @Column(name = "restaurant_rating", nullable = false) private int restaurantRating;
    @Column(name = "rider_rating") private Integer riderRating;
    @Column(length = 600) private String comment;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public Review() {}
    public static Review create(String orderId, String customerId, String restaurantId, String riderId,
                                int restaurantRating, Integer riderRating, String comment) {
        Review r = new Review();
        r.id = UUID.randomUUID().toString();
        r.orderId = orderId;
        r.customerId = customerId;
        r.restaurantId = restaurantId;
        r.riderId = riderId;
        r.restaurantRating = restaurantRating;
        r.riderRating = riderRating;
        r.comment = comment;
        r.createdAt = Instant.now();
        return r;
    }

    public String getId() { return id; }
    public String getOrderId() { return orderId; }
    public String getCustomerId() { return customerId; }
    public String getRestaurantId() { return restaurantId; }
    public String getRiderId() { return riderId; }
    public int getRestaurantRating() { return restaurantRating; }
    public Integer getRiderRating() { return riderRating; }
    public String getComment() { return comment; }
    public Instant getCreatedAt() { return createdAt; }
}
