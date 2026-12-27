package com.tomatolive.features;

import jakarta.persistence.*;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "user_addresses")
public class UserAddress {
    @Id @Column(length = 36) private String id;
    @Column(name = "user_id", nullable = false, length = 36) private String userId;
    @Column(nullable = false, length = 50) private String label;
    @Column(name = "full_address", nullable = false, length = 500) private String fullAddress;
    @Column(length = 200) private String landmark;
    @Column(nullable = false) private double lat;
    @Column(nullable = false) private double lng;
    @Column(name = "is_default", nullable = false) private boolean isDefault;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public UserAddress() {}
    public static UserAddress create(String userId, String label, String fullAddress, String landmark, double lat, double lng, boolean isDefault) {
        UserAddress a = new UserAddress();
        a.id = UUID.randomUUID().toString();
        a.userId = userId;
        a.label = label;
        a.fullAddress = fullAddress;
        a.landmark = landmark;
        a.lat = lat;
        a.lng = lng;
        a.isDefault = isDefault;
        a.createdAt = Instant.now();
        return a;
    }

    public String getId() { return id; }
    public String getUserId() { return userId; }
    public String getLabel() { return label; }
    public String getFullAddress() { return fullAddress; }
    public String getLandmark() { return landmark; }
    public double getLat() { return lat; }
    public double getLng() { return lng; }
    public boolean isDefault() { return isDefault; }
    public void setDefault(boolean d) { this.isDefault = d; }
    public Instant getCreatedAt() { return createdAt; }
}
