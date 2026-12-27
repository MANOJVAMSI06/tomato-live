package com.tomatolive.features;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;

public interface CouponRepository extends JpaRepository<Coupon, String> {
    List<Coupon> findByActiveTrueOrderByMinOrderAmountAsc();
}
