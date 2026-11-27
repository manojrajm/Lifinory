package com.lifnory.identity.infrastructure;

import com.lifnory.identity.domain.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.Optional;
import java.util.UUID;

/**
 * Spring Data JPA Repository for database access on the 'users' table.
 */
@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    /**
     * Finds an active (non-soft-deleted) user by case-insensitive email.
     */
    @Query("SELECT u FROM User u WHERE lower(u.email) = lower(:email) AND u.deletedAt IS NULL")
    Optional<User> findByEmailActive(@Param("email") String email);

    /**
     * Checks if an active user exists with the given email address.
     */
    @Query("SELECT count(u) > 0 FROM User u WHERE lower(u.email) = lower(:email) AND u.deletedAt IS NULL")
    boolean existsByEmailActive(@Param("email") String email);

    @Query("SELECT u FROM User u WHERE u.deletedAt IS NULL")
    java.util.List<User> findAllActive();
}
