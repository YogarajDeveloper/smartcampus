package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.OneToOne;
import jakarta.persistence.Table;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "staff")
@Getter
@Setter
public class Staff extends BaseEntity {
    @OneToOne(optional = false)
    @JoinColumn(name = "user_id", unique = true)
    private User user;
    @Column(nullable = false, unique = true, length = 30)
    private String employeeId;
    @Column(length = 60)
    private String designation;
    @ManyToOne
    @JoinColumn(name = "department_id")
    private Department department;
    private LocalDate joiningDate;
}
