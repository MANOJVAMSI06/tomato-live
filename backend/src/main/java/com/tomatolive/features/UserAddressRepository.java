package com.tomatolive.features;

import org.springframework.data.jpa.repository.JpaRepository;
import java.util.List;
import java.util.Optional;

public interface UserAddressRepository extends JpaRepository<UserAddress, String> {
    List<UserAddress> findByUserIdOrderByIsDefaultDescCreatedAtDesc(String userId);
    Optional<UserAddress> findByIdAndUserId(String id, String userId);
}
