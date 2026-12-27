package com.tomatolive.restaurant;

import com.fasterxml.jackson.annotation.JsonProperty;
import com.tomatolive.common.BusinessException;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.List;

@RestController
@RequestMapping("/api/restaurants")
public class RestaurantController {

    private final RestaurantRepository restaurantRepository;
    private final MenuItemRepository menuItemRepository;

    public RestaurantController(RestaurantRepository restaurantRepository, MenuItemRepository menuItemRepository) {
        this.restaurantRepository = restaurantRepository;
        this.menuItemRepository = menuItemRepository;
    }

    @GetMapping
    public List<RestaurantDto> list(@RequestParam(required = false) String q,
                                    @RequestParam(required = false) String cuisine,
                                    @RequestParam(name = "include_eval", defaultValue = "false") boolean includeEval) {
        List<Restaurant> rows;
        if (q != null && !q.isBlank()) {
            rows = restaurantRepository.findByNameContainingIgnoreCaseOrCuisineContainingIgnoreCase(q.trim(), q.trim());
        } else {
            rows = restaurantRepository.findAll();
        }
        return rows.stream()
                .filter(r -> includeEval || !r.getName().startsWith("Eval Kitchen"))
                .filter(r -> cuisine == null || cuisine.isBlank() || r.getCuisine().toLowerCase().contains(cuisine.toLowerCase()))
                .map(RestaurantDto::from)
                .toList();
    }

    @GetMapping("/{id}")
    public RestaurantDetailDto detail(@PathVariable String id) {
        Restaurant r = restaurantRepository.findById(id)
                .orElseThrow(() -> new BusinessException(HttpStatus.NOT_FOUND, "RESTAURANT_NOT_FOUND", "Restaurant not found."));
        List<MenuItemDto> items = menuItemRepository.findByRestaurantId(id)
                .stream().map(MenuItemDto::from).toList();
        return new RestaurantDetailDto(RestaurantDto.from(r), items);
    }

    public record RestaurantDto(
            String id,
            String name,
            String cuisine,
            String description,
            @JsonProperty("image_url") String imageUrl,
            BigDecimal rating,
            @JsonProperty("avg_prep_minutes") int avgPrepMinutes,
            @JsonProperty("delivery_fee") BigDecimal deliveryFee,
            String address,
            double lat,
            double lng,
            @JsonProperty("is_open") boolean open,
            @JsonProperty("offer_badge") String offerBadge,
            @JsonProperty("pure_veg") boolean pureVeg,
            @JsonProperty("review_count") int reviewCount
    ) {
        public static RestaurantDto from(Restaurant r) {
            return new RestaurantDto(r.getId(), r.getName(), r.getCuisine(), r.getDescription(),
                    r.getImageUrl(), r.getRating(), r.getAvgPrepMinutes(), r.getDeliveryFee(),
                    r.getAddress(), r.getLat(), r.getLng(), r.isOpen(),
                    r.getOfferBadge(), r.isPureVeg(), r.getReviewCount());
        }
    }

    public record MenuItemDto(
            String id,
            @JsonProperty("restaurant_id") String restaurantId,
            String name,
            String description,
            String category,
            BigDecimal price,
            @JsonProperty("image_url") String imageUrl,
            @JsonProperty("is_veg") boolean veg,
            @JsonProperty("is_available") boolean available
    ) {
        public static MenuItemDto from(MenuItem m) {
            return new MenuItemDto(m.getId(), m.getRestaurantId(), m.getName(), m.getDescription(),
                    m.getCategory(), m.getPrice(), m.getImageUrl(), m.isVeg(), m.isAvailable());
        }
    }

    public record RestaurantDetailDto(RestaurantDto restaurant, List<MenuItemDto> menu) {}
}
