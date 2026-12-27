package com.tomatolive.features;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;

@Entity
@Table(name = "coupons")
public class Coupon {
    @Id @Column(length = 40) private String code;
    @Column(nullable = false, length = 160) private String title;
    @Column(length = 300) private String description;
    @Column(name = "discount_type", nullable = false, length = 20) private String discountType; // PERCENT or FLAT
    @Column(name = "discount_value", nullable = false, precision = 10, scale = 2) private BigDecimal discountValue;
    @Column(name = "min_order_amount", nullable = false, precision = 10, scale = 2) private BigDecimal minOrderAmount;
    @Column(name = "max_discount", nullable = false, precision = 10, scale = 2) private BigDecimal maxDiscount;
    @Column(name = "is_active", nullable = false) private boolean active = true;
    @Column(name = "created_at", nullable = false) private Instant createdAt;

    public Coupon() {}
    public static Coupon create(String code, String title, String description, String type,
                                BigDecimal value, BigDecimal minOrder, BigDecimal maxDiscount) {
        Coupon c = new Coupon();
        c.code = code.toUpperCase().trim();
        c.title = title;
        c.description = description;
        c.discountType = type;
        c.discountValue = value;
        c.minOrderAmount = minOrder;
        c.maxDiscount = maxDiscount;
        c.active = true;
        c.createdAt = Instant.now();
        return c;
    }

    public BigDecimal calculateDiscount(BigDecimal subtotal) {
        if (!active || subtotal.compareTo(minOrderAmount) < 0) return BigDecimal.ZERO;
        BigDecimal disc;
        if ("PERCENT".equalsIgnoreCase(discountType)) {
            disc = subtotal.multiply(discountValue).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        } else {
            disc = discountValue;
        }
        return disc.min(maxDiscount).min(subtotal).setScale(2, RoundingMode.HALF_UP);
    }

    public String getCode() { return code; }
    public String getTitle() { return title; }
    public String getDescription() { return description; }
    public String getDiscountType() { return discountType; }
    public BigDecimal getDiscountValue() { return discountValue; }
    public BigDecimal getMinOrderAmount() { return minOrderAmount; }
    public BigDecimal getMaxDiscount() { return maxDiscount; }
    public boolean isActive() { return active; }
}
