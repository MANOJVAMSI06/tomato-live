package com.tomatolive.features;

import com.tomatolive.auth.Role;
import com.tomatolive.auth.User;
import com.tomatolive.auth.UserRepository;
import com.tomatolive.config.AppProperties;
import com.tomatolive.restaurant.MenuItem;
import com.tomatolive.restaurant.MenuItemRepository;
import com.tomatolive.restaurant.Restaurant;
import com.tomatolive.restaurant.RestaurantRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.List;

/**
 * Idempotent V2 enrichment seed: runs safely on BOTH fresh and already-seeded Neon databases.
 * Adds coupons, offer badges, pure-veg flags, saved demo addresses, and 4 extra curated kitchens.
 */
@Component
@Order(20)
public class ZomatoSeedRunner implements ApplicationRunner {

    private static final Logger log = LoggerFactory.getLogger(ZomatoSeedRunner.class);

    private final AppProperties props;
    private final CouponRepository couponRepo;
    private final RestaurantRepository restaurantRepo;
    private final MenuItemRepository menuItemRepo;
    private final UserRepository userRepo;
    private final UserAddressRepository addressRepo;
    private final PasswordEncoder passwordEncoder;

    public ZomatoSeedRunner(AppProperties props,
                            CouponRepository couponRepo,
                            RestaurantRepository restaurantRepo,
                            MenuItemRepository menuItemRepo,
                            UserRepository userRepo,
                            UserAddressRepository addressRepo,
                            PasswordEncoder passwordEncoder) {
        this.props = props;
        this.couponRepo = couponRepo;
        this.restaurantRepo = restaurantRepo;
        this.menuItemRepo = menuItemRepo;
        this.userRepo = userRepo;
        this.addressRepo = addressRepo;
        this.passwordEncoder = passwordEncoder;
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (!props.seed().enabled()) return;

        // 1. Seed Coupons
        seedCoupon("TOMATO50", "50% OFF up to ₹100", "Valid on orders above ₹199", "PERCENT", "50", "199", "100");
        seedCoupon("FEAST100", "FLAT ₹100 OFF", "Perfect for family & group feasts above ₹499", "FLAT", "100", "499", "100");
        seedCoupon("FIRSTFREE", "₹75 OFF First Order", "Welcome gift on orders above ₹149", "FLAT", "75", "149", "75");
        seedCoupon("WEEKEND20", "20% OFF up to ₹150", "Weekend special on orders above ₹299", "PERCENT", "20", "299", "150");

        // 2. Enrich existing seeded restaurants with offer badges & pure veg tags
        MapBadges();

        // 3. Add 4 more iconic Zomato-style restaurants if not present
        String hash = passwordEncoder.encode("Tomato123!");
        seedExtraRestaurant("south@tomatolive.app", "Dakshin Tiffin House", "South Indian, Dosa",
                "Crisp ghee roast dosas, fluffy idlis, and piping-hot filter kaapi.",
                "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=900&q=80",
                "4.80", 12, "19.00", "Gachibowli Circle, Hyderabad", 17.4401, 78.3489,
                "40% OFF up to ₹80", true, hash, List.of(
                        item("Ghee Podi Masala Dosa", "Golden crisp crepe roasted in desi ghee with spiced lentil podi", "Dosa", "159.00", true, "https://images.unsplash.com/photo-1668236543090-82eba5ee5976?w=600&q=80"),
                        item("Button Idli Sambar Bowl", "12 mini steamed idlis soaked in aromatic drumstick sambar", "Idli", "129.00", true, "https://images.unsplash.com/photo-1589301760014-d929f3979dbc?w=600&q=80"),
                        item("Medu Vada Plate", "Two crunchy lentil fritters with coconut & tomato chutneys", "Starters", "109.00", true, "https://images.unsplash.com/photo-1630383249896-424e482df921?w=600&q=80"),
                        item("Madras Filter Coffee", "Authentic brass-tumbler decoction coffee with frothy milk", "Beverages", "69.00", true, "https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&q=80")
                ));

        seedExtraRestaurant("desserts@tomatolive.app", "Velvet Crumb Patisserie", "Desserts, Bakery, Ice Cream",
                "Belgian chocolate tarts, thick shakes, waffles, and handcrafted gelatos.",
                "https://images.unsplash.com/photo-1551024601-bec78aea704b?w=900&q=80",
                "4.90", 10, "25.00", "Jubilee Hills Rd 36, Hyderabad", 17.4326, 78.4071,
                "BUY 1 GET 1", true, hash, List.of(
                        item("Belgian Dark Chocolate Waffle", "Warm crispy waffle drenched in 70% dark chocolate ganache", "Waffles", "229.00", true, "https://images.unsplash.com/photo-1562376552-0d160a2f238d?w=600&q=80"),
                        item("Salted Caramel Cheesecake", "Creamy New York baked slice with toasted biscuit crust", "Cakes", "249.00", true, "https://images.unsplash.com/photo-1533134242443-d4fd215305ad?w=600&q=80"),
                        item("Oreo Fudge Thick Shake", "Double scoop vanilla gelato blitzed with crushed Oreos", "Shakes", "189.00", true, "https://images.unsplash.com/photo-1572490122747-3968b75cc699?w=600&q=80"),
                        item("Hazelnut Brownie Sundae", "Warm walnut brownie topped with roasted hazelnut fudge", "Sundae", "219.00", true, "https://images.unsplash.com/photo-1606313564200-e75d5e30476c?w=600&q=80")
                ));

        seedExtraRestaurant("tandoor@tomatolive.app", "Koyla & Spice Tandoor", "North Indian, Kebabs",
                "Charcoal-fired tandoori platters, dal makhani slow-simmered 18 hours.",
                "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=900&q=80",
                "4.70", 20, "29.00", "Madhapur Ayyappa Society, Hyderabad", 17.4525, 78.3965,
                "FLAT ₹100 OFF", false, hash, List.of(
                        item("Murgh Malai Tikka", "Creamy cardamom-marinated chicken skewers from the clay oven", "Starters", "319.00", false, "https://images.unsplash.com/photo-1599487488170-d11ec9c172f0?w=600&q=80"),
                        item("18-Hour Dal Makhani", "Rich black lentils finished with cultured butter & cream", "Curries", "249.00", true, "https://images.unsplash.com/photo-1546833999-b9f581a1996d?w=600&q=80"),
                        item("Paneer Lababdar", "Charred cottage cheese cubes in spiced onion-tomato silk gravy", "Curries", "279.00", true, "https://images.unsplash.com/photo-1631452180519-c014fe946bc7?w=600&q=80"),
                        item("Amritsari Kulcha Combo", "Stuffed crispy kulcha served with tangy chole & pickled onions", "Combos", "229.00", true, "https://images.unsplash.com/photo-1626777552726-4a6b54c97e46?w=600&q=80")
                ));

        seedExtraRestaurant("healthy@tomatolive.app", "GreenBowl Kitchen", "Healthy, Salads, Bowls",
                "High-protein grain bowls, cold-pressed juices, and wholesome wraps.",
                "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=900&q=80",
                "4.60", 12, "20.00", "Financial District, Hyderabad", 17.4239, 78.3498,
                "20% OFF up to ₹120", false, hash, List.of(
                        item("Grilled Chicken Teriyaki Bowl", "Brown rice, charred broccoli, edamame & sesame glaze", "Bowls", "299.00", false, "https://images.unsplash.com/photo-1546069901-ba9599a7e63c?w=600&q=80"),
                        item("Avocado Quinoa Crunch Salad", "Hass avocado, roasted chickpeas, feta & lemon vinaigrette", "Salads", "269.00", true, "https://images.unsplash.com/photo-1512621776951-a57141f2eefd?w=600&q=80"),
                        item("Smoky Paneer Protein Wrap", "Whole-wheat tortilla packed with grilled paneer & mint yogurt", "Wraps", "219.00", true, "https://images.unsplash.com/photo-1626700051175-6818013e1d4f?w=600&q=80")
                ));

        // 4. Seed default saved addresses for customer@tomatolive.app
        userRepo.findByEmailIgnoreCase("customer@tomatolive.app").ifPresent(customer -> {
            if (addressRepo.findByUserIdOrderByIsDefaultDescCreatedAtDesc(customer.getId()).isEmpty()) {
                addressRepo.save(UserAddress.create(customer.getId(), "Home",
                        "Tower B, Flat 1204, My Home Bhooja, HITEC City", "Opposite Cyber Towers", 17.4495, 78.3872, true));
                addressRepo.save(UserAddress.create(customer.getId(), "Work",
                        "Floor 7, Mindspace Building 12B, Madhapur", "Near Raidurg Metro", 17.4418, 78.3804, false));
            }
        });

        log.info("Tomato Live V2 Zomato enrichment seed ready.");
    }

    private void seedCoupon(String code, String title, String desc, String type, String val, String min, String max) {
        if (!couponRepo.existsById(code)) {
            couponRepo.save(Coupon.create(code, title, desc, type,
                    new BigDecimal(val), new BigDecimal(min), new BigDecimal(max)));
        }
    }

    private void MapBadges() {
        for (Restaurant r : restaurantRepo.findAll()) {
            if (r.getOfferBadge() == null || r.getOfferBadge().isBlank()) {
                String name = r.getName().toLowerCase();
                if (name.contains("deccan")) r.setOfferBadge("50% OFF up to ₹100");
                else if (name.contains("forno")) r.setOfferBadge("FREE DELIVERY");
                else if (name.contains("smash")) r.setOfferBadge("₹75 OFF above ₹149");
                else if (name.contains("wok")) r.setOfferBadge("20% OFF up to ₹150");
                else r.setOfferBadge("FLAT ₹50 OFF");
                restaurantRepo.save(r);
            }
        }
    }

    private void seedExtraRestaurant(String email, String name, String cuisine, String desc,
                                     String img, String rating, int prep, String fee, String addr,
                                     double lat, double lng, String badge, boolean pureVeg,
                                     String hash, List<SItem> items) {
        if (userRepo.existsByEmailIgnoreCase(email)) return;
        User owner = userRepo.save(User.create(email, hash, name + " Partner", Role.RESTAURANT, "+91-9000044444"));
        Restaurant rest = Restaurant.create(owner.getId(), name, cuisine, desc, img,
                new BigDecimal(rating), prep, new BigDecimal(fee), addr, lat, lng);
        rest.setOfferBadge(badge);
        rest.setPureVeg(pureVeg);
        rest = restaurantRepo.save(rest);
        for (SItem s : items) {
            menuItemRepo.save(MenuItem.create(rest.getId(), s.name, s.desc, s.cat, new BigDecimal(s.price), s.img, s.veg));
        }
    }

    private SItem item(String name, String desc, String cat, String price, boolean veg, String img) {
        return new SItem(name, desc, cat, price, veg, img);
    }
    private record SItem(String name, String desc, String cat, String price, boolean veg, String img) {}
}
