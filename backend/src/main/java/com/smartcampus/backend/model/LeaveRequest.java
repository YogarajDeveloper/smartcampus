package com.smartcampus.backend.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.JoinColumn;
import jakarta.persistence.ManyToOne;
import jakarta.persistence.Table;
import java.time.Instant;
import java.time.LocalDate;
import lombok.Getter;
import lombok.Setter;

@Entity
@Table(name = "leave_requests")
@Getter
@Setter
public class LeaveRequest extends BaseEntity {
    @ManyToOne(optional = false)
    @JoinColumn(name = "student_id")
    private Student student;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Enums.LeaveType type;
    @Column(name = "from_date", nullable = false)
    private LocalDate fromDate;
    @Column(name = "to_date", nullable = false)
    private LocalDate toDate;
    @Column(nullable = false, length = 500)
    private String reason;
    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Enums.LeaveStatus status = Enums.LeaveStatus.PENDING;
    @ManyToOne
    @JoinColumn(name = "reviewed_by")
    private User reviewedBy;
    private Instant reviewedAt;
    @Column(length = 300)
    private String remarks;

    public boolean covers(LocalDate d) {
        return !d.isBefore(fromDate) && !d.isAfter(toDate);
    }
}
