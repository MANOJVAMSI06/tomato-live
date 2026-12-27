package com.tomatolive.features;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_favorites", uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "restaurant_id"}))
public class UserFavorite {
    @Id @Column(length = 36) private String id;
    @Column(name = "user_id", nullable = false, length = 36) private String userId;
    @Column(name = "restaurant_id", nullable = false, length = 36) private String restaurantId;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public UserFavorite() {}
    public static UserFavorite create(String userId, String restaurantId) {
        UserFavorite f = new UserFavorite();
        f.id = UUID.randomUUID().toString();
        f.userId = userId;
        f.restaurantId = restaurantId;
        f.createdAt = Instant.now();
        return f;
    }
    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getRestaurantId() { return restaurantId; }
    public Instant getCreatedAt() { return createdAt; }
}
