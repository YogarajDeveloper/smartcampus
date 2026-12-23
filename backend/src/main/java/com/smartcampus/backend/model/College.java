package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "college")
@Getter
@Setter
public class College extends BaseEntity {
    @Column(nullable = false, length = 150)
    private String name;
    @Column(nullable = false, length = 20)
    private String code;
    @Column(length = 300)
    private String address;
    @Column(length = 20)
    private String phone;
    @Column(length = 120)
    private String email;
}
