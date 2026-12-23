package com.smartcampus.backend.repo;

import com.smartcampus.backend.model.*;
import java.time.DayOfWeek;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface UserRepository extends JpaRepository<User, Long> {
    Optional<User> findByEmailIgnoreCase(String email);
    boolean existsByEmailIgnoreCase(String email);
    Optional<User> findByInviteTokenHash(String hash);
    List<User> findByRoleName(String roleName);
    List<User> findByRoleNameAndDepartmentId(String roleName, Long departmentId);
    long countByRoleName(String roleName);
    @Query("select u from User u join u.role r join r.permissions p where p.code = :code and u.status = com.smartcampus.backend.model.UserStatus.ACTIVE")
    List<User> findActiveWithPermission(@Param("code") String code);
    long countByRoleId(Long roleId);
    long countByRoleNameAndDepartmentId(String roleName, Long departmentId);
}
