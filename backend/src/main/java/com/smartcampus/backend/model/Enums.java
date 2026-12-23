package com.smartcampus.backend.model;

/** Holder for small domain enums. */
public final class Enums {
    private Enums() {}

    /** How far a role's permissions reach. */
    public enum RoleScope { GLOBAL, DEPARTMENT, SELF }

    public enum SubjectType { THEORY, LAB }

    public enum TimetableStatus { DRAFT, SUBMITTED, APPROVED, REJECTED }

    public enum SessionStatus { OPEN, LOCKED }

    public enum AttendanceStatus {
        PRESENT, ABSENT, LATE, OD;

        /** LATE and OD count as attended for percentage purposes. */
        public boolean attended() {
            return this != ABSENT;
        }
    }

    public enum LeaveType { LEAVE, OD }

    public enum LeaveStatus { PENDING, APPROVED, REJECTED }
}
