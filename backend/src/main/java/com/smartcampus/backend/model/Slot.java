package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import java.time.LocalTime;
import lombok.Getter;
import lombok.Setter;

/** A period of the day, e.g. slot 1 = 09:00–09:50. */
@Entity
@Table(name = "slots")
@Getter
@Setter
public class Slot extends BaseEntity {
    @Column(nullable = false, unique = true)
    private int slotNo;
    @Column(nullable = false)
    private LocalTime startTime;
    @Column(nullable = false)
    private LocalTime endTime;
}
