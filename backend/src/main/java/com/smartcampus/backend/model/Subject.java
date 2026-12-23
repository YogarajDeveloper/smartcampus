package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "subjects")
@Getter
@Setter
public class Subject extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "department_id")
    private Department department;
    @Column(nullable = false)
    private int semester;
    @Column(nullable = false, length = 100)
    private String name;
    @Column(nullable = false, unique = true, length = 12)
    private String code;
    @Column(nullable = false)
    private int credits;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Enums.SubjectType type;
}
