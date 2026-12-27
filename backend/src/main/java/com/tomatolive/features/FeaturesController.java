package com.tomatolive.features;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.tomatolive.auth.UserPrincipal;
import com.tomatolive.auth.UserRepository;
import com.tomatolive.common.BusinessException;
import com.tomatolive.common.GeoUtils;
import com.tomatolive.order.Order;
import com.tomatolive.order.OrderItem;
import com.tomatolive.order.OrderItemRepository;
import com.tomatolive.order.OrderRepository;
import com.tomatolive.order.OrderStatus;
import com.tomatolive.restaurant.MenuItem;
import com.tomatolive.restaurant.MenuItemRepository;
import com.tomatolive.restaurant.Restaurant;
import com.tomatolive.restaurant.RestaurantController;
import com.tomatolive.restaurant.RestaurantRepository;
import com.tomatolive.rider.Rider;
import com.tomatolive.rider.RiderRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api")
public class FeaturesController {

    private final UserAddressRepository addressRepo;
    private final UserFavoriteRepository favoriteRepo;
    private final CouponRepository couponRepo;
    private final ReviewRepository reviewRepo;
    private final RestaurantRepository restaurantRepo;
    private final MenuItemRepository menuItemRepo;
    private final OrderRepository orderRepo;
    private final OrderItemRepository orderItemRepo;
    private final RiderRepository riderRepo;
    private final UserRepository userRepo;

    public FeaturesController(UserAddressRepository addressRepo,
                              UserFavoriteRepository favoriteRepo,
                              CouponRepository couponRepo,
                              ReviewRepository reviewRepo,
                              RestaurantRepository restaurantRepo,
                              MenuItemRepository menuItemRepo,
                              OrderRepository orderRepo,
                              OrderItemRepository orderItemRepo,
                              RiderRepository riderRepo,
                              UserRepository userRepo) {
        this.addressRepo = addressRepo;
        this.favoriteRepo = favoriteRepo;
        this.couponRepo = couponRepo;
        this.reviewRepo = reviewRepo;
        this.restaurantRepo = restaurantRepo;
        this.menuItemRepo = menuItemRepo;
        this.orderRepo = orderRepo;
        this.orderItemRepo = orderItemRepo;
        this.riderRepo = riderRepo;
        this.userRepo = userRepo;
    }

    // ==================== COUPONS ====================
    @GetMapping("/coupons")
    public List<CouponDto> listCoupons() {
        return couponRepo.findByActiveTrueOrderByMinOrderAmountAsc().stream()
                .map(c -> new CouponDto(c.getCode(), c.getTitle(), c.getDescription(),
                        c.getDiscountType(), c.getDiscountValue(), c.getMinOrderAmount(), c.getMaxDiscount()))
                .toList();
    }

    @PostMapping("/coupons/validate")
    public Map<String, Object> validateCoupon(@RequestBody ValidateCouponReq req) {
        String code = req.code() != null ? req.code().trim().toUpperCase() : "";
        BigDecimal subtotal = req.subtotal() != null ? req.subtotal() : BigDecimal.ZERO;
        Coupon c = couponRepo.findById(code)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "COUPON_NOT_FOUND", "Coupon code not found."));
        if (!c.isActive()) {
            throw new BusinessException(HttpStatus.CONFLICT, "COUPON_INACTIVE", "This coupon is no longer active.");
        }
        if (subtotal.compareTo(c.getMinOrderAmount()) < 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "MIN_ORDER_NOT_MET",
                    "Minimum order value ₹" + c.getMinOrderAmount() + " required for " + c.getCode() + ".");
        }
        BigDecimal discount = c.calculateDiscount(subtotal);
        return Map.of(
                "code", c.getCode(),
                "title", c.getTitle(),
                "discount_amount", discount,
                "final_total", subtotal.subtract(discount).max(BigDecimal.ONE).setScale(2, RoundingMode.HALF_UP)
        );
    }

    // ==================== SAVED ADDRESSES ====================
    @GetMapping("/addresses")
    public List<AddressDto> listAddresses(@AuthenticationPrincipal UserPrincipal principal) {
        return addressRepo.findByUserIdOrderByIsDefaultDescCreatedAtDesc(principal.userId()).stream()
                .map(AddressDto::from).toList();
    }

    @PostMapping("/addresses")
    @Transactional
    public AddressDto createAddress(@AuthenticationPrincipal UserPrincipal principal, @RequestBody CreateAddressReq req) {
        if (req.fullAddress() == null || req.fullAddress().isBlank()) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "full_address is required.");
        }
        double lat = req.lat() != null ? req.lat() : 17.4502;
        double lng = req.lng() != null ? req.lng() : 78.3878;
        if (!GeoUtils.isValidCoord(lat, lng)) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "INVALID_COORDINATES", "Invalid coordinates.");
        }
        boolean makeDefault = Boolean.TRUE.equals(req.isDefault());
        if (makeDefault) {
            for (UserAddress existing : addressRepo.findByUserIdOrderByIsDefaultDescCreatedAtDesc(principal.userId())) {
                if (existing.isDefault()) {
                    existing.setDefault(false);
                    addressRepo.save(existing);
                }
            }
        }
        UserAddress saved = addressRepo.save(UserAddress.create(
                principal.userId(),
                req.label() != null && !req.label().isBlank() ? req.label().trim() : "Home",
                req.fullAddress().trim(),
                req.landmark(),
                lat, lng, makeDefault
        ));
        return AddressDto.from(saved);
    }

    @DeleteMapping("/addresses/{id}")
    @Transactional
    public Map<String, Object> deleteAddress(@PathVariable String id, @AuthenticationPrincipal UserPrincipal principal) {
        UserAddress a = addressRepo.findByIdAndUserId(id, principal.userId())
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "ADDRESS_NOT_FOUND", "Address not found."));
        addressRepo.delete(a);
        return Map.of("deleted", true, "id", id);
    }

    // ==================== FAVORITES ====================
    @GetMapping("/favorites")
    public List<String> listFavorites(@AuthenticationPrincipal UserPrincipal principal) {
        return favoriteRepo.findByUserId(principal.userId()).stream().map(UserFavorite::getRestaurantId).toList();
    }

    @PostMapping("/favorites/{restaurantId}/toggle")
    @Transactional
    public Map<String, Object> toggleFavorite(@PathVariable String restaurantId, @AuthenticationPrincipal UserPrincipal principal) {
        var existing = favoriteRepo.findByUserIdAndRestaurantId(principal.userId(), restaurantId);
        if (existing.isPresent()) {
            favoriteRepo.delete(existing.get());
            return Map.of("restaurant_id", restaurantId, "favorite", false);
        }
        restaurantRepo.findById(restaurantId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "RESTAURANT_NOT_FOUND", "Restaurant not found."));
        favoriteRepo.save(UserFavorite.create(principal.userId(), restaurantId));
        return Map.of("restaurant_id", restaurantId, "favorite", true);
    }

    // ==================== REVIEWS & RATINGS ====================
    @GetMapping("/restaurants/{id}/reviews")
    public List<ReviewDto> listRestaurantReviews(@PathVariable String id) {
        return reviewRepo.findByRestaurantIdOrderByCreatedAtDesc(id).stream()
                .map(r -> new ReviewDto(
                        r.getId(),
                        r.getOrderId(),
                        userRepo.findById(r.getCustomerId()).map(u -> u.getFullName()).orElse("Verified Diner"),
                        r.getRestaurantRating(),
                        r.getRiderRating(),
                        r.getComment(),
                        r.getCreatedAt()
                )).toList();
    }

    @PostMapping("/orders/{id}/review")
    @Transactional
    public ReviewDto submitReview(@PathVariable String id,
                                  @RequestBody CreateReviewReq req,
                                  @AuthenticationPrincipal UserPrincipal principal) {
        Order order = orderRepo.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "ORDER_NOT_FOUND", "Order not found."));
        if (!order.getCustomerId().equals(principal.userId()) && !principal.isAdmin()) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the ordering customer can rate this order.");
        }
        if (order.getStatus() != OrderStatus.DELIVERED) {
            throw new BusinessException(HttpStatus.CONFLICT, "ORDER_NOT_DELIVERED", "You can review an order once it is delivered.");
        }
        if (reviewRepo.existsByOrderId(id)) {
            throw new BusinessException(HttpStatus.CONFLICT, "REVIEW_EXISTS", "This order has already been reviewed.");
        }
        int restRating = Math.max(1, Math.min(5, req.restaurantRating() != null ? req.restaurantRating() : 5));
        Integer riderRating = req.riderRating() != null ? Math.max(1, Math.min(5, req.riderRating())) : null;
        Review saved = reviewRepo.save(Review.create(
                id, order.getCustomerId(), order.getRestaurantId(), order.getRiderId(),
                restRating, riderRating, req.comment() != null ? req.comment().trim() : null
        ));

        // Recalculate restaurant rating authoritatively
        List<Review> all = reviewRepo.findByRestaurantIdOrderByCreatedAtDesc(order.getRestaurantId());
        double avg = all.stream().mapToInt(Review::getRestaurantRating).average().orElse(restRating);
        restaurantRepo.findById(order.getRestaurantId()).ifPresent(rest -> {
            rest.setReviewStats(BigDecimal.valueOf(avg).setScale(2, RoundingMode.HALF_UP), all.size());
            restaurantRepo.save(rest);
        });

        return new ReviewDto(saved.getId(), saved.getOrderId(), principal.fullName(),
                saved.getRestaurantRating(), saved.getRiderRating(), saved.getComment(), saved.getCreatedAt());
    }

    // ==================== RESTAURANT MENU CRUD & ANALYTICS ====================
    @PostMapping("/restaurants/{id}/menu")
    @Transactional
    public RestaurantController.MenuItemDto addMenuItem(@PathVariable String id,
                                                        @RequestBody MenuItemReq req,
                                                        @AuthenticationPrincipal UserPrincipal principal) {
        verifyRestaurantOwner(id, principal);
        if (req.name() == null || req.name().isBlank() || req.price() == null || req.price().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BusinessException(HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", "Valid dish name and positive price required.");
        }
        String img = req.imageUrl() != null && !req.imageUrl().isBlank()
                ? req.imageUrl().trim()
                : "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80";
        MenuItem saved = menuItemRepo.save(MenuItem.create(
                id, req.name().trim(),
                req.description() != null ? req.description().trim() : "Chef's special dish.",
                req.category() != null && !req.category().isBlank() ? req.category().trim() : "Mains",
                req.price(), img, Boolean.TRUE.equals(req.veg())
        ));
        return RestaurantController.MenuItemDto.from(saved);
    }

    @PatchMapping("/restaurants/{id}/menu/{itemId}")
    @Transactional
    public RestaurantController.MenuItemDto updateMenuItem(@PathVariable String id,
                                                           @PathVariable String itemId,
                                                           @RequestBody MenuItemReq req,
                                                           @AuthenticationPrincipal UserPrincipal principal) {
        verifyRestaurantOwner(id, principal);
        MenuItem item = menuItemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "MENU_ITEM_NOT_FOUND", "Menu item not found."));
        if (!item.getRestaurantId().equals(id)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Dish does not belong to your restaurant.");
        }
        item.updateDetails(req.name(), req.description(), req.category(), req.price(), req.veg(), req.available());
        return RestaurantController.MenuItemDto.from(menuItemRepo.save(item));
    }

    @DeleteMapping("/restaurants/{id}/menu/{itemId}")
    @Transactional
    public Map<String, Object> deleteMenuItem(@PathVariable String id,
                                              @PathVariable String itemId,
                                              @AuthenticationPrincipal UserPrincipal principal) {
        verifyRestaurantOwner(id, principal);
        MenuItem item = menuItemRepo.findById(itemId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "MENU_ITEM_NOT_FOUND", "Menu item not found."));
        if (!item.getRestaurantId().equals(id)) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Dish does not belong to your restaurant.");
        }
        menuItemRepo.delete(item);
        return Map.of("deleted", true, "id", itemId);
    }

    @PatchMapping("/restaurants/{id}/toggle-open")
    @Transactional
    public Map<String, Object> toggleOpen(@PathVariable String id,
                                          @RequestBody Map<String, Boolean> body,
                                          @AuthenticationPrincipal UserPrincipal principal) {
        Restaurant rest = verifyRestaurantOwner(id, principal);
        boolean next = body.getOrDefault("is_open", !rest.isOpen());
        rest.setOpen(next);
        restaurantRepo.save(rest);
        return Map.of("restaurant_id", id, "is_open", rest.isOpen());
    }

    @GetMapping("/restaurants/{id}/analytics")
    public Map<String, Object> restaurantAnalytics(@PathVariable String id,
                                                   @AuthenticationPrincipal UserPrincipal principal) {
        Restaurant rest = verifyRestaurantOwner(id, principal);
        List<Order> orders = orderRepo.findByRestaurantIdOrderByPlacedAtDesc(id, PageRequest.of(0, 500));
        BigDecimal totalRevenue = orders.stream()
                .filter(o -> o.getStatus() != OrderStatus.CANCELLED)
                .map(Order::getTotal)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        Instant startOfDay = Instant.now().truncatedTo(ChronoUnit.DAYS);
        long todayOrders = orders.stream().filter(o -> !o.getPlacedAt().isBefore(startOfDay)).count();
        long delivered = orders.stream().filter(o -> o.getStatus() == OrderStatus.DELIVERED).count();
        long cancelled = orders.stream().filter(o -> o.getStatus() == OrderStatus.CANCELLED).count();
        BigDecimal avgOrder = orders.isEmpty() ? BigDecimal.ZERO
                : totalRevenue.divide(BigDecimal.valueOf(Math.max(1, orders.size() - cancelled)), 2, RoundingMode.HALF_UP);

        Map<String, Integer> dishCounts = new HashMap<>();
        for (Order o : orders) {
            if (o.getStatus() == OrderStatus.CANCELLED) continue;
            for (OrderItem oi : orderItemRepo.findByOrderId(o.getId())) {
                dishCounts.merge(oi.getName(), oi.getQuantity(), Integer::sum);
            }
        }
        List<Map<String, Object>> topDishes = dishCounts.entrySet().stream()
                .sorted(Map.Entry.<String, Integer>comparingByValue().reversed())
                .limit(6)
                .map(e -> Map.<String, Object>of("name", e.getKey(), "orders", e.getValue()))
                .toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("restaurant_id", id);
        out.put("name", rest.getName());
        out.put("is_open", rest.isOpen());
        out.put("rating", rest.getRating());
        out.put("review_count", rest.getReviewCount());
        out.put("total_orders", orders.size());
        out.put("today_orders", todayOrders);
        out.put("delivered_orders", delivered);
        out.put("cancelled_orders", cancelled);
        out.put("total_revenue", totalRevenue.setScale(2, RoundingMode.HALF_UP));
        out.put("avg_order_value", avgOrder);
        out.put("top_dishes", topDishes);
        return out;
    }

    // ==================== RIDER EARNINGS ====================
    @GetMapping("/riders/{id}/earnings")
    public Map<String, Object> riderEarnings(@PathVariable String id,
                                             @AuthenticationPrincipal UserPrincipal principal) {
        Rider rider = riderRepo.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "RIDER_NOT_FOUND", "Rider not found."));
        if (!principal.isAdmin() && !id.equals(principal.actorId()) && !rider.getUserId().equals(principal.userId())) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Not authorized to view these earnings.");
        }
        List<Order> trips = orderRepo.findByRiderIdOrderByPlacedAtDesc(id, PageRequest.of(0, 200));
        List<Order> delivered = trips.stream().filter(o -> o.getStatus() == OrderStatus.DELIVERED).toList();
        BigDecimal basePay = BigDecimal.ZERO;
        BigDecimal surgeBonus = BigDecimal.ZERO;
        List<Map<String, Object>> history = new ArrayList<>();
        for (Order o : delivered) {
            BigDecimal base = new BigDecimal("35.00");
            BigDecimal mult = o.getSurgeMultiplier() != null ? o.getSurgeMultiplier() : BigDecimal.ONE;
            BigDecimal bonus = base.multiply(mult.subtract(BigDecimal.ONE)).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            if (o.isBatched()) bonus = bonus.add(new BigDecimal("15.00"));
            basePay = basePay.add(base);
            surgeBonus = surgeBonus.add(bonus);
            history.add(Map.of(
                    "order_id", o.getId(),
                    "delivered_at", o.getDeliveredAt() != null ? o.getDeliveredAt().toString() : o.getUpdatedAt().toString(),
                    "base_pay", base,
                    "bonus", bonus,
                    "total_pay", base.add(bonus),
                    "is_batched", o.isBatched()
            ));
        }
        List<Review> riderReviews = reviewRepo.findAll().stream()
                .filter(r -> id.equals(r.getRiderId()) && r.getRiderRating() != null)
                .toList();
        double avgRating = riderReviews.isEmpty() ? 4.9
                : Math.round(riderReviews.stream().mapToInt(Review::getRiderRating).average().orElse(4.9) * 10.0) / 10.0;

        return Map.of(
                "rider_id", id,
                "name", rider.getName(),
                "delivered_trips", delivered.size(),
                "active_trips", rider.getActiveOrders(),
                "base_earnings", basePay,
                "surge_and_batch_bonus", surgeBonus,
                "total_earnings", basePay.add(surgeBonus),
                "avg_rating", avgRating,
                "trip_history", history
        );
    }

    private Restaurant verifyRestaurantOwner(String restaurantId, UserPrincipal principal) {
        Restaurant rest = restaurantRepo.findById(restaurantId)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "RESTAURANT_NOT_FOUND", "Restaurant not found."));
        if (principal.isAdmin()) return rest;
        if (!principal.isRestaurant() || (!restaurantId.equals(principal.actorId()) && !rest.getOwnerUserId().equals(principal.userId()))) {
            throw new BusinessException(HttpStatus.FORBIDDEN, "FORBIDDEN", "Only the restaurant owner or admin can manage this restaurant.");
        }
        return rest;
    }

    public record CouponDto(String code, String title, String description,
                            @JsonProperty("discount_type") String discountType,
                            @JsonProperty("discount_value") BigDecimal discountValue,
                            @JsonProperty("min_order_amount") BigDecimal minOrderAmount,
                            @JsonProperty("max_discount") BigDecimal maxDiscount) {}
    public record ValidateCouponReq(String code, BigDecimal subtotal) {}
    public record CreateAddressReq(String label, @JsonProperty("full_address") String fullAddress,
                                   String landmark, Double lat, Double lng, @JsonProperty("is_default") Boolean isDefault) {}
    public record AddressDto(String id, String label, @JsonProperty("full_address") String fullAddress,
                             String landmark, double lat, double lng, @JsonProperty("is_default") boolean isDefault) {
        static AddressDto from(UserAddress a) {
            return new AddressDto(a.getId(), a.getLabel(), a.getFullAddress(), a.getLandmark(), a.getLat(), a.getLng(), a.isDefault());
        }
    }
    public record CreateReviewReq(@JsonProperty("restaurant_rating") Integer restaurantRating,
                                  @JsonProperty("rider_rating") Integer riderRating, String comment) {}
    public record ReviewDto(String id, @JsonProperty("order_id") String orderId,
                            @JsonProperty("customer_name") String customerName,
                            @JsonProperty("restaurant_rating") int restaurantRating,
                            @JsonProperty("rider_rating") Integer riderRating,
                            String comment, @JsonProperty("created_at") Instant createdAt) {}
    public record MenuItemReq(String name, String description, String category, BigDecimal price,
                              @JsonProperty("image_url") String imageUrl,
                              @JsonProperty("is_veg") Boolean veg,
                              @JsonProperty("is_available") Boolean available) {}
}
