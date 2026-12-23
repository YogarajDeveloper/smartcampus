package com.smartcampus.backend.flow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;

import com.smartcampus.backend.service.RealtimeService;
import com.smartcampus.backend.support.Api;
import com.smartcampus.backend.support.Api.Res;
import com.smartcampus.backend.support.MutableClock;
import com.smartcampus.backend.support.TestClockConfig;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.StreamSupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;
import tools.jackson.databind.JsonNode;

/**
 * Walks the whole product flow in build-order milestones:
 * auth/RBAC -> users -> setup -> mapping -> timetable -> attendance -> real-time -> audit/exports.
 * Each step depends on the previous ones (shared static state, ordered methods).
 */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClockConfig.class)
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class CampusFlowIntegrationTest {
    static final String PWD = "Password@1";

    @Autowired MockMvc mvc;
    @Autowired MutableClock clock;
    @Autowired RealtimeService realtime;
    Api api;

    // shared state across ordered steps
    static String superAdmin, principal, admin, hodCse, hodEce, f1, f2, s1, s2, s3;
    static long cseId, eceId, slot1, slot2, slot3, hodCseUserId, hodEceUserId, f1Id, f2Id;
    static long class3a, class3b, dbmsId, osId, ttA, ttB, wedP1EntryId;
    static long s1StudentId, s2StudentId, s2UserId, s3StudentId, s3UserId;

    @BeforeEach
    void setUp() {
        api = new Api(mvc);
    }

    // ===================================================================== 1. Auth & RBAC

    @Test @Order(1)
    void m1_authAndProtectedRoutes() {
        api.get(null, "/api/users", 401);
        api.get("garbage.token.value", "/api/users", 401);
        Res bad = api.post(null, "/api/auth/login", Map.of("email", "superadmin@test.edu", "password", "wrong"), 401);
        assertThat(bad.message()).isEqualTo("Invalid email or password");
        Res unknown = api.post(null, "/api/auth/login", Map.of("email", "nobody@test.edu", "password", "x"), 401);
        assertThat(unknown.message()).isEqualTo("Invalid email or password"); // no account enumeration

        Res ok = api.post(null, "/api/auth/login", Map.of("email", "superadmin@test.edu", "password", "Admin@123"), 200);
        superAdmin = ok.body().path("accessToken").asString();
        assertThat(ok.body().path("refreshToken").asString()).isNotBlank();
        JsonNode me = api.get(superAdmin, "/api/auth/me", 200).body();
        assertThat(me.path("role").asString()).isEqualTo("SUPER_ADMIN");
        assertThat(texts(me.path("permissions"))).contains("timetable.approve", "user.create:PRINCIPAL", "role.manage");
    }

    @Test @Order(2)
    void m1_refreshTokenRotationAndReuseDetection() {
        Res login = api.post(null, "/api/auth/login", Map.of("email", "superadmin@test.edu", "password", "Admin@123"), 200);
        String r1 = login.body().path("refreshToken").asString();
        Res refreshed = api.post(null, "/api/auth/refresh", Map.of("refreshToken", r1), 200);
        String r2 = refreshed.body().path("refreshToken").asString();
        assertThat(r2).isNotEqualTo(r1);
        api.get(refreshed.body().path("accessToken").asString(), "/api/auth/me", 200);
        // Re-using the rotated token is treated as theft: all sessions for the user are revoked
        api.post(null, "/api/auth/refresh", Map.of("refreshToken", r1), 401);
        api.post(null, "/api/auth/refresh", Map.of("refreshToken", r2), 401);
    }

    // ===================================================================== 3. College setup (by Super Admin)

    @Test @Order(10)
    void m3_superAdminSetsUpCollegeYearDepartmentsSlots() {
        api.put(superAdmin, "/api/college", Map.of("name", "Test Institute", "code", "TI"), 200);
        JsonNode ay = api.post(superAdmin, "/api/academic-years",
                Map.of("label", "2026-27", "startDate", "2026-06-01", "endDate", "2027-05-31", "current", true), 201).body();
        assertThat(ay.path("current").asBoolean()).isTrue();
        api.post(superAdmin, "/api/academic-years",
                Map.of("label", "2027-28", "startDate", "2027-05-01", "endDate", "2028-04-30", "current", false), 409); // overlaps

        cseId = api.post(superAdmin, "/api/departments", Map.of("name", "Computer Science", "code", "CSE"), 201).body().path("id").asLong();
        eceId = api.post(superAdmin, "/api/departments", Map.of("name", "Electronics", "code", "ECE"), 201).body().path("id").asLong();
        Res dup = api.post(superAdmin, "/api/departments", Map.of("name", "Another", "code", "CSE"), 409);
        assertThat(dup.field("code")).contains("already exists");

        slot1 = api.post(superAdmin, "/api/slots", Map.of("slotNo", 1, "startTime", "09:00", "endTime", "09:50"), 201).body().path("id").asLong();
        slot2 = api.post(superAdmin, "/api/slots", Map.of("slotNo", 2, "startTime", "09:50", "endTime", "10:40"), 201).body().path("id").asLong();
        slot3 = api.post(superAdmin, "/api/slots", Map.of("slotNo", 3, "startTime", "10:50", "endTime", "11:40"), 201).body().path("id").asLong();
        Res overlap = api.post(superAdmin, "/api/slots", Map.of("slotNo", 4, "startTime", "11:00", "endTime", "11:30"), 409);
        assertThat(overlap.field("startTime")).contains("Overlaps with slot 3");
    }

    // ===================================================================== 2. User management + RBAC creation rules

    @Test @Order(20)
    void m2_superAdminCreatesPrincipalAndAdmin() {
        api.post(superAdmin, "/api/users", user("Dr Principal", "principal@test.edu", "PRINCIPAL", null, PWD), 201);
        api.post(superAdmin, "/api/users", user("Office Admin", "admin@test.edu", "ADMIN", null, PWD), 201);
        principal = api.login("principal@test.edu", PWD);
        admin = api.login("admin@test.edu", PWD);
        // Super Admin can never be created through the API
        api.post(superAdmin, "/api/users", user("Another SA", "sa2@test.edu", "SUPER_ADMIN", null, PWD), 403);
    }

    @Test @Order(21)
    void m2_adminCreatesHods_principalAssignsThem() {
        Map<String, Object> hod = user("Dr Kavya", "hod.cse@test.edu", "HOD", cseId, PWD);
        hod.put("employeeId", "EMP-1");
        hodCseUserId = api.post(admin, "/api/users", hod, 201).body().path("id").asLong();
        Map<String, Object> hod2 = user("Dr Vivek", "hod.ece@test.edu", "HOD", eceId, PWD);
        hod2.put("employeeId", "EMP-2");
        hodEceUserId = api.post(admin, "/api/users", hod2, 201).body().path("id").asLong();

        Map<String, Object> noEmp = user("Dr NoEmp", "noemp@test.edu", "HOD", cseId, PWD);
        assertThat(api.post(admin, "/api/users", noEmp, 400).field("employeeId")).contains("Employee ID is required");
        Map<String, Object> dupEmail = user("Dup", "HOD.CSE@test.edu", "HOD", cseId, PWD);
        dupEmail.put("employeeId", "EMP-9");
        assertThat(api.post(admin, "/api/users", dupEmail, 409).field("email")).contains("already registered");

        // Principal cannot create departments (no department.manage), but assigns HODs
        api.post(principal, "/api/departments", Map.of("name", "Mech", "code", "MECH"), 403);
        api.put(principal, "/api/departments/" + cseId + "/hod", Map.of("userId", hodEceUserId), 400); // wrong dept
        JsonNode d = api.put(principal, "/api/departments/" + cseId + "/hod", Map.of("userId", hodCseUserId), 200).body();
        assertThat(d.path("hodName").asString()).isEqualTo("Dr Kavya");
        api.put(principal, "/api/departments/" + eceId + "/hod", Map.of("userId", hodEceUserId), 200);
        // Admin lacks hod.assign
        api.put(admin, "/api/departments/" + cseId + "/hod", Map.of("userId", hodCseUserId), 403);

        hodCse = api.login("hod.cse@test.edu", PWD);
        hodEce = api.login("hod.ece@test.edu", PWD);
        JsonNode notes = api.get(hodCse, "/api/notifications", 200).body();
        assertThat(notes.path("unread").asLong()).isGreaterThanOrEqualTo(1);
    }

    // ===================================================================== 3. Department-scoped setup by HOD

    @Test @Order(30)
    void m3_hodCreatesClassesAndSubjects_onlyInOwnDepartment() {
        class3a = api.post(hodCse, "/api/classes", Map.of("departmentId", cseId, "year", 3, "section", "A", "semester", 5), 201).body().path("id").asLong();
        class3b = api.post(hodCse, "/api/classes", Map.of("departmentId", cseId, "year", 3, "section", "B", "semester", 5), 201).body().path("id").asLong();
        api.post(hodCse, "/api/classes", Map.of("departmentId", cseId, "year", 3, "section", "A", "semester", 5), 409);
        Res other = api.post(hodCse, "/api/classes", Map.of("departmentId", eceId, "year", 1, "section", "A", "semester", 1), 403);
        assertThat(other.message()).contains("own department");

        dbmsId = api.post(hodCse, "/api/subjects", subject(cseId, 5, "Database Systems", "CS301"), 201).body().path("id").asLong();
        osId = api.post(hodCse, "/api/subjects", subject(cseId, 5, "Operating Systems", "CS302"), 201).body().path("id").asLong();
        api.post(hodCse, "/api/subjects", subject(cseId, 5, "Duplicate", "CS301"), 409);
        api.post(hodCse, "/api/subjects", subject(eceId, 5, "Signals", "EC301"), 403);

        // HOD of ECE cannot see CSE's classes by default listing
        JsonNode eceClasses = api.get(hodEce, "/api/classes", 200).body();
        assertThat(eceClasses.size()).isZero();
    }

    @Test @Order(31)
    void m2_hodCreatesFaculty_scopeAndRoleLimits() {
        Map<String, Object> fa = user("Prof Rahul", "rahul@test.edu", "FACULTY", cseId, PWD);
        fa.put("employeeId", "EMP-10");
        f1Id = api.post(hodCse, "/api/users", fa, 201).body().path("id").asLong();
        Map<String, Object> fb = user("Prof Divya", "divya@test.edu", "FACULTY", cseId, PWD);
        fb.put("employeeId", "EMP-11");
        f2Id = api.post(hodCse, "/api/users", fb, 201).body().path("id").asLong();

        Map<String, Object> wrongDept = user("Prof Other", "other@test.edu", "FACULTY", eceId, PWD);
        wrongDept.put("employeeId", "EMP-12");
        assertThat(api.post(hodCse, "/api/users", wrongDept, 403).message()).contains("own department");
        assertThat(api.post(hodCse, "/api/users", user("Pat Two", "p2@test.edu", "PRINCIPAL", null, PWD), 403).message())
                .contains("not allowed to create Principal");

        // Invite flow: no password -> pending + activation link
        Map<String, Object> invited = user("Prof Invite", "invite@test.edu", "FACULTY", cseId, null);
        invited.put("employeeId", "EMP-13");
        JsonNode inv = api.post(hodCse, "/api/users", invited, 201).body();
        assertThat(inv.path("status").asString()).isEqualTo("PENDING_ACTIVATION");
        String token = inv.path("activationLink").asString().replaceAll(".*token=", "");
        api.post(null, "/api/auth/login", Map.of("email", "invite@test.edu", "password", PWD), 403);
        assertThat(api.get(null, "/api/auth/invite/validate?token=" + token, 200).body().path("email").asString()).isEqualTo("invite@test.edu");
        api.post(null, "/api/auth/invite/complete", Map.of("token", token, "password", "weak"), 400);
        api.post(null, "/api/auth/invite/complete", Map.of("token", token, "password", PWD), 200);
        api.post(null, "/api/auth/invite/complete", Map.of("token", token, "password", PWD), 400); // single use
        api.login("invite@test.edu", PWD);

        f1 = api.login("rahul@test.edu", PWD);
        f2 = api.login("divya@test.edu", PWD);
        api.get(f1, "/api/users", 403); // faculty cannot list users
        api.post(f1, "/api/classes", Map.of("departmentId", cseId, "year", 2, "section", "A", "semester", 3), 403);
    }

    @Test @Order(32)
    void m2_bulkCsvImportIsAtomicWithRowErrors() {
        String bad = "name,email,roll_no,reg_no,admission_year\n"
                + "Good Student,good@test.edu,R01,REG001,2024\n"
                + "Bad Email,not-an-email,R02,REG002,2024\n"
                + "Dup Roll,dup@test.edu,R01,REG003,2024\n"
                + "Bad Year,year@test.edu,R04,REG004,abc\n";
        Res r = api.upload(hodCse, "/api/users/import", "students.csv", bad, Map.of("role", "STUDENT", "classId", "" + class3a), 400);
        assertThat(r.message()).contains("3 of 4 row(s) are invalid");
        List<Integer> rows = new ArrayList<>();
        r.body().path("details").forEach(d -> rows.add(d.path("row").asInt()));
        assertThat(rows).containsExactly(3, 4, 5);
        assertThat(api.get(hodCse, "/api/students?classId=" + class3a, 200).body().size()).isZero(); // nothing imported

        api.upload(hodCse, "/api/users/import", "students.csv", "name,email\nA,a@test.edu\n",
                Map.of("role", "STUDENT", "classId", "" + class3a), 400);
        api.upload(hodCse, "/api/users/import", "students.txt", "x", Map.of("role", "STUDENT", "classId", "" + class3a), 400);
        api.upload(hodEce, "/api/users/import", "students.csv", bad, Map.of("role", "STUDENT", "classId", "" + class3a), 403);

        String good = "name,email,roll_no,reg_no,admission_year,password\n"
                + "Aarav Sharma,s1@test.edu,R01,REG001,2024,Password@1\n"
                + "Diya Patel,s2@test.edu,R02,REG002,2024,Password@1\n"
                + "\"Ishaan O'Reddy\",s3@test.edu,R03,REG003,2024,Password@1\n";
        JsonNode ok = api.upload(hodCse, "/api/users/import", "students.csv", good, Map.of("role", "STUDENT", "classId", "" + class3a), 201).body();
        assertThat(ok.path("created").asInt()).isEqualTo(3);
        JsonNode list = api.get(hodCse, "/api/students?classId=" + class3a, 200).body();
        assertThat(list.size()).isEqualTo(3);
        assertThat(list.get(2).path("name").asString()).isEqualTo("Ishaan O'Reddy");
        s1StudentId = list.get(0).path("id").asLong();
        s2StudentId = list.get(1).path("id").asLong();
        s2UserId = list.get(1).path("userId").asLong();
        s3StudentId = list.get(2).path("id").asLong();
        s3UserId = list.get(2).path("userId").asLong();
        s1 = api.login("s1@test.edu", PWD);
        s2 = api.login("s2@test.edu", PWD);
        s3 = api.login("s3@test.edu", PWD);

        // Parent linked to student 1
        Map<String, Object> parent = user("Parent One", "parent@test.edu", "PARENT", null, PWD);
        parent.put("studentId", s1StudentId);
        api.post(hodCse, "/api/users", parent, 201);
        api.post(hodCse, "/api/users", parent, 409);
    }

    // ===================================================================== 4. Faculty-subject-class mapping

    @Test @Order(40)
    void m4_hodMapsFacultyToSubjectAndClass() {
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f1Id, "subjectId", dbmsId, "classId", class3a), 201);
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f2Id, "subjectId", osId, "classId", class3a), 201);
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f1Id, "subjectId", dbmsId, "classId", class3b), 201);
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f2Id, "subjectId", osId, "classId", class3b), 201);
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f1Id, "subjectId", dbmsId, "classId", class3a), 409);
        // a student cannot be mapped as faculty
        api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", s2UserId, "subjectId", dbmsId, "classId", class3a), 400);
        // semester mismatch
        long sem3 = api.post(hodCse, "/api/subjects", subject(cseId, 3, "Data Structures", "CS201"), 201).body().path("id").asLong();
        Res mismatch = api.post(hodCse, "/api/faculty-subjects", Map.of("facultyId", f1Id, "subjectId", sem3, "classId", class3a), 400);
        assertThat(mismatch.field("subjectId")).contains("semester 3");
        // faculty sees only their own mapping
        JsonNode mine = api.get(f1, "/api/faculty-subjects?facultyId=" + f1Id, 200).body();
        assertThat(mine.size()).isEqualTo(2);
    }

    // ===================================================================== 5. Timetable: grid, clashes, approval

    @Test @Order(50)
    void m5_buildTimetable_validationAndClashDetection() {
        ttA = api.post(hodCse, "/api/timetables", Map.of("classId", class3a), 201).body().path("id").asLong();
        api.post(hodCse, "/api/timetables", Map.of("classId", class3a), 409);
        api.post(f1, "/api/timetables", Map.of("classId", class3b), 403);

        JsonNode saved = api.put(hodCse, "/api/timetables/" + ttA + "/entries", Map.of("entries", List.of(
                entry("WEDNESDAY", slot1, dbmsId, f1Id, "A-301"),
                entry("WEDNESDAY", slot2, osId, f2Id, "A-301"),
                entry("MONDAY", slot1, dbmsId, f1Id, "A-301"))), 200).body();
        assertThat(saved.path("entries").size()).isEqualTo(3);
        for (JsonNode e : saved.path("entries")) {
            if (e.path("day").asString().equals("WEDNESDAY") && e.path("slotNo").asInt() == 1) wedP1EntryId = e.path("id").asLong();
        }

        ttB = api.post(hodCse, "/api/timetables", Map.of("classId", class3b), 201).body().path("id").asLong();
        // f1 already teaches 3-A on Wednesday period 1
        Res fc = api.put(hodCse, "/api/timetables/" + ttB + "/entries", Map.of("entries", List.of(
                entry("WEDNESDAY", slot1, dbmsId, f1Id, "B-201"))), 409);
        assertThat(fc.body().path("details").get(0).path("type").asString()).isEqualTo("FACULTY_CLASH");
        assertThat(fc.body().path("details").get(0).path("message").asString()).contains("CSE-3-A");
        // room A-301 is taken by 3-A on Wednesday period 2
        Res rc = api.put(hodCse, "/api/timetables/" + ttB + "/entries", Map.of("entries", List.of(
                entry("WEDNESDAY", slot2, dbmsId, f1Id, "a-301"))), 409);
        assertThat(rc.body().path("details").get(0).path("type").asString()).isEqualTo("ROOM_CLASH");
        // f2 is not mapped to DBMS; two subjects in one cell; Sunday not allowed
        Res inv = api.put(hodCse, "/api/timetables/" + ttB + "/entries", Map.of("entries", List.of(
                entry("TUESDAY", slot1, dbmsId, f2Id, "B-201"),
                entry("TUESDAY", slot2, dbmsId, f1Id, "B-201"),
                entry("TUESDAY", slot2, osId, f2Id, "B-201"))), 400);
        assertThat(inv.body().path("details").size()).isEqualTo(2);
        api.put(hodCse, "/api/timetables/" + ttB + "/entries", Map.of("entries", List.of(
                entry("SUNDAY", slot1, dbmsId, f1Id, "B-201"))), 400);
        // a valid, non-clashing grid saves
        api.put(hodCse, "/api/timetables/" + ttB + "/entries", Map.of("entries", List.of(
                entry("WEDNESDAY", slot3, dbmsId, f1Id, "B-201"))), 200);
        // other department's HOD cannot edit
        api.put(hodEce, "/api/timetables/" + ttA + "/entries", Map.of("entries", List.of()), 403);
    }

    @Test @Order(51)
    void m5_submitApproveWorkflow() {
        api.post(f1, "/api/timetables/" + ttA + "/submit", null, 403);
        api.post(principal, "/api/timetables/" + ttA + "/approve", null, 409); // still draft
        api.post(hodCse, "/api/timetables/" + ttA + "/submit", null, 200);
        api.put(hodCse, "/api/timetables/" + ttA + "/entries", Map.of("entries", List.of()), 409); // locked while submitted
        assertThat(notificationTypes(principal)).contains("TIMETABLE_SUBMITTED");

        api.post(hodCse, "/api/timetables/" + ttA + "/approve", null, 403); // HOD cannot approve
        api.post(principal, "/api/timetables/" + ttA + "/reject", Map.of(), 400);   // remarks required
        api.post(principal, "/api/timetables/" + ttA + "/reject", Map.of("remarks", "Move OS to the morning"), 200);
        assertThat(notificationTypes(hodCse)).contains("TIMETABLE_REJECTED");
        api.post(hodCse, "/api/timetables/" + ttA + "/submit", null, 200);
        JsonNode approved = api.post(principal, "/api/timetables/" + ttA + "/approve", Map.of(), 200).body();
        assertThat(approved.path("status").asString()).isEqualTo("APPROVED");
        assertThat(approved.path("reviewedBy").asString()).isEqualTo("Dr Principal");

        assertThat(notificationTypes(s1)).contains("TIMETABLE_PUBLISHED");
        assertThat(notificationTypes(f2)).contains("TIMETABLE_PUBLISHED");
        api.put(hodCse, "/api/timetables/" + ttA + "/entries", Map.of("entries", List.of()), 409); // approved -> reopen first

        // Students see the published class timetable; faculty see only their periods
        assertThat(api.get(s1, "/api/timetables/me/week", 200).body().size()).isEqualTo(3);
        assertThat(api.get(f2, "/api/timetables/me/week", 200).body().size()).isEqualTo(1);
        api.get(s1, "/api/timetables/" + ttA, 200);
        api.get(s1, "/api/timetables/" + ttB, 403); // not their class / not approved
        api.get(s1, "/api/timetables", 200);
    }

    // ===================================================================== 6. Attendance

    @Test @Order(60)
    void m6_facultyMarksAttendance_defaultsPresentTapsAbsentees() {
        JsonNode today = api.get(f1, "/api/timetables/me/day", 200).body();
        assertThat(today.size()).isEqualTo(1);
        assertThat(today.get(0).path("subjectCode").asString()).isEqualTo("CS301");

        JsonNode roster = api.get(f1, "/api/attendance/roster?entryId=" + wedP1EntryId + "&date=2026-12-16", 200).body();
        assertThat(roster.path("students").size()).isEqualTo(3);
        assertThat(roster.path("canEdit").asBoolean()).isTrue();
        roster.path("students").forEach(s -> assertThat(s.path("status").asString()).isEqualTo("PRESENT"));

        api.get(f2, "/api/attendance/roster?entryId=" + wedP1EntryId + "&date=2026-12-16", 403); // not their period
        api.post(s1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of()), 403); // students cannot mark
        api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-23", Map.of()), 400); // future
        Res wrongDay = api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-15", Map.of()), 400);
        assertThat(wrongDay.field("date")).contains("WEDNESDAY");
        api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(999999L, "ABSENT")), 400); // not in class

        JsonNode session = api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(s2StudentId, "ABSENT")), 200).body();
        assertThat(session.path("present").asLong()).isEqualTo(2);
        assertThat(session.path("absent").asLong()).isEqualTo(1);
        assertThat(session.path("locked").asBoolean()).isFalse();

        // Student 2 is told immediately, and is below 75% -> shortage alert
        JsonNode s2Notes = api.get(s2, "/api/notifications", 200).body().path("items");
        List<String> titles = new ArrayList<>();
        s2Notes.forEach(n -> titles.add(n.path("title").asString()));
        assertThat(titles).contains("Marked absent in CS301", "Attendance shortage");

        JsonNode mine = api.get(s2, "/api/attendance/me", 200).body().get(0);
        assertThat(mine.path("conducted").asLong()).isEqualTo(1);
        assertThat(mine.path("attended").asLong()).isZero();
        assertThat(mine.path("shortage").asBoolean()).isTrue();
        assertThat(api.get(s1, "/api/attendance/me", 200).body().get(0).path("percentage").asDouble()).isEqualTo(100.0);

        // Faculty can still correct within the window (edit is audit-logged)
        api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(s3StudentId, "LATE")), 200);
    }

    @Test @Order(61)
    void m6_lockAfterWindow_onlyHodEdits_andEditIsLogged() {
        clock.advance(Duration.ofHours(25));
        JsonNode roster = api.get(f1, "/api/attendance/roster?entryId=" + wedP1EntryId + "&date=2026-12-16", 200).body();
        assertThat(roster.path("locked").asBoolean()).isTrue();
        assertThat(roster.path("canEdit").asBoolean()).isFalse();
        Res denied = api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(s2StudentId, "PRESENT")), 403);
        assertThat(denied.message()).contains("locked");

        api.post(hodEce, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(s2StudentId, "PRESENT")), 403);
        JsonNode edited = api.post(hodCse, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-16", Map.of(s2StudentId, "PRESENT")), 200).body();
        assertThat(edited.path("absent").asLong()).isZero();

        JsonNode logs = api.get(hodCse, "/api/audit-logs?entityType=AttendanceSession&entityId=" + edited.path("id").asLong(), 200).body();
        List<String> actions = new ArrayList<>();
        logs.forEach(l -> actions.add(l.path("action").asString() + " " + l.path("details").asString()));
        assertThat(actions).anyMatch(a -> a.startsWith("ATTENDANCE_EDITED_AFTER_LOCK") && a.contains("R02: ABSENT -> PRESENT"));
        assertThat(actions).anyMatch(a -> a.startsWith("ATTENDANCE_EDITED ") && a.contains("R03: PRESENT -> LATE"));
        assertThat(actions).anyMatch(a -> a.startsWith("ATTENDANCE_MARKED"));
        clock.set(TestClockConfig.START);
    }

    @Test @Order(62)
    void m3_substituteForOneDay() {
        // assign f2 to cover f1's Wednesday P1 on 23 Dec only
        api.post(f1, "/api/substitutions", Map.of("entryId", wedP1EntryId, "date", "2026-12-23", "substituteId", f2Id), 403);
        api.post(hodCse, "/api/substitutions", Map.of("entryId", wedP1EntryId, "date", "2026-12-22", "substituteId", f2Id), 400); // Tuesday
        api.post(hodCse, "/api/substitutions", Map.of("entryId", wedP1EntryId, "date", "2026-12-23", "substituteId", f1Id), 400); // same person
        api.post(hodCse, "/api/substitutions", Map.of("entryId", wedP1EntryId, "date", "2026-12-23", "substituteId", f2Id,
                "reason", "Conference"), 201);
        api.post(hodCse, "/api/substitutions", Map.of("entryId", wedP1EntryId, "date", "2026-12-23", "substituteId", f2Id), 409);
        assertThat(notificationTypes(f2)).contains("SUBSTITUTION");

        clock.set(LocalDateTime.of(2026, 12, 23, 9, 30));
        List<String> f2Today = new ArrayList<>();
        api.get(f2, "/api/timetables/me/day", 200).body().forEach(p -> f2Today.add(p.path("slotNo").asInt() + ":" + p.path("substitution").asBoolean()));
        assertThat(f2Today).containsExactly("1:true", "2:false");
        assertThat(api.get(f1, "/api/timetables/me/day", 200).body().size()).isZero();

        api.post(f1, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-23", Map.of()), 403);
        api.post(f2, "/api/attendance/mark", mark(wedP1EntryId, "2026-12-23", Map.of(s1StudentId, "ABSENT")), 200);
    }

    @Test @Order(63)
    void m6_leaveAndOnDuty() {
        // s1 was absent on 23 Dec while at a symposium -> applies OD
        api.post(f1, "/api/leaves", Map.of("type", "OD", "fromDate", "2026-12-23", "toDate", "2026-12-23", "reason", "Inter-college symposium"), 403);
        JsonNode od = api.post(s1, "/api/leaves", Map.of("type", "OD", "fromDate", "2026-12-23", "toDate", "2026-12-23",
                "reason", "Inter-college symposium"), 201).body();
        api.post(s1, "/api/leaves", Map.of("type", "LEAVE", "fromDate", "2026-12-22", "toDate", "2026-12-24", "reason", "Overlapping request"), 409);
        assertThat(notificationTypes(hodCse)).contains("LEAVE_REQUEST");

        long odId = od.path("id").asLong();
        api.post(s2, "/api/leaves/" + odId + "/approve", null, 403);
        api.post(f1, "/api/leaves/" + odId + "/reject", Map.of(), 400); // remarks required
        // f1 teaches CSE-3-A, so may decide
        api.post(f1, "/api/leaves/" + odId + "/approve", Map.of("remarks", "Certificate verified"), 200);
        api.post(f1, "/api/leaves/" + odId + "/approve", null, 409); // already decided

        JsonNode s1Sum = api.get(s1, "/api/attendance/me", 200).body().get(0);
        assertThat(s1Sum.path("conducted").asLong()).isEqualTo(2);
        assertThat(s1Sum.path("attended").asLong()).isEqualTo(2); // ABSENT converted to OD
        assertThat(notificationTypes(s1)).contains("LEAVE_DECISION");
        // parent sees the child's attendance (read-only)
        String parent = api.login("parent@test.edu", PWD);
        assertThat(api.get(parent, "/api/attendance/me", 200).body().get(0).path("studentName").asString()).isEqualTo("Aarav Sharma");
        api.post(parent, "/api/leaves", Map.of("type", "LEAVE", "fromDate", "2026-12-24", "toDate", "2026-12-24", "reason", "Family function"), 403);
        clock.set(TestClockConfig.START);
    }

    // ===================================================================== 6/8. Reports and exports

    @Test @Order(70)
    void m8_reportsAndExports() {
        JsonNode cls = api.get(hodCse, "/api/reports/attendance?type=class&id=" + class3a, 200).body();
        assertThat(cls.path("rows").size()).isEqualTo(3);
        assertThat(cls.path("headers").get(4).asString()).isEqualTo("%");

        JsonNode subj = api.get(f1, "/api/reports/attendance?type=subject&id=" + class3a + "&subjectId=" + dbmsId, 200).body();
        assertThat(subj.path("title").asString()).contains("CS301");
        api.get(hodEce, "/api/reports/attendance?type=class&id=" + class3a, 403);
        api.get(hodCse, "/api/reports/attendance?type=department&id=" + cseId, 200);
        api.get(hodCse, "/api/reports/attendance?type=department&id=" + eceId, 403);
        api.get(hodCse, "/api/reports/attendance?type=college", 403);
        api.get(principal, "/api/reports/attendance?type=college", 200);
        api.get(s1, "/api/reports/attendance?type=student&id=" + s1StudentId, 200);
        api.get(s1, "/api/reports/attendance?type=student&id=" + s2StudentId, 403);
        api.get(hodCse, "/api/reports/attendance?type=bogus&id=1", 400);

        Res xlsx = api.get(hodCse, "/api/reports/attendance?type=class&id=" + class3a + "&format=xlsx", 200);
        assertThat(new String(xlsx.raw(), 0, 2)).isEqualTo("PK"); // zip container
        Res pdf = api.get(principal, "/api/reports/attendance?type=department&id=" + cseId + "&format=pdf", 200);
        assertThat(new String(pdf.raw(), 0, 4)).isEqualTo("%PDF");
    }

    // ===================================================================== 7. Real-time and dashboards

    @Test @Order(80)
    void m7_dashboardsAndLiveStream() throws Exception {
        JsonNode p = api.get(principal, "/api/dashboard", 200).body();
        JsonNode cse = StreamSupport.stream(p.path("college").path("departments").spliterator(), false)
                .filter(d -> d.path("code").asString().equals("CSE")).findFirst().orElseThrow();
        assertThat(cse.path("total").asLong()).isEqualTo(3);
        assertThat(cse.path("percentage").asDouble()).isEqualTo(100.0);
        assertThat(p.path("department").isNull()).isTrue();

        JsonNode h = api.get(hodCse, "/api/dashboard", 200).body();
        assertThat(h.path("college").isNull()).isTrue();
        assertThat(h.path("department").path("classes").size()).isEqualTo(2);

        JsonNode st = api.get(s2, "/api/dashboard", 200).body();
        assertThat(st.path("myAttendance").path("conducted").asLong()).isEqualTo(2); // 16 Dec + 23 Dec

        // SSE: the stream opens asynchronously and joins the user's rooms
        int before = realtime.subscriberCount("user:" + s3UserId);
        mvc.perform(get("/api/realtime/stream").param("access_token", s3)).andExpect(request().asyncStarted());
        assertThat(realtime.subscriberCount("user:" + s3UserId)).isEqualTo(before + 1);
        assertThat(realtime.subscriberCount("class:" + class3a)).isGreaterThanOrEqualTo(1);
        mvc.perform(get("/api/realtime/stream")).andExpect(result -> assertThat(result.getResponse().getStatus()).isEqualTo(401));
    }

    // ===================================================================== 8. Account lifecycle, role management, audit

    @Test @Order(90)
    void m2_deactivationRevokesAccessImmediately_andPasswordReset() {
        String s3Token = api.login("s3@test.edu", PWD);
        api.patch(f1, "/api/users/" + s3UserId + "/status", Map.of("active", false), 403);
        api.patch(hodEce, "/api/users/" + s3UserId + "/status", Map.of("active", false), 403);
        api.patch(admin, "/api/users/" + s3UserId + "/status", Map.of("active", false), 200);
        api.get(s3Token, "/api/auth/me", 401);                 // existing token stops working at once
        api.post(null, "/api/auth/login", Map.of("email", "s3@test.edu", "password", PWD), 403);
        api.patch(hodCse, "/api/users/" + s3UserId + "/status", Map.of("active", true), 200);

        JsonNode reset = api.post(hodCse, "/api/users/" + s3UserId + "/reset-password", Map.of(), 200).body();
        String temp = reset.path("temporaryPassword").asString();
        assertThat(temp).matches("^(?=.*[a-z])(?=.*[A-Z])(?=.*\\d).{8,}$");
        api.post(null, "/api/auth/login", Map.of("email", "s3@test.edu", "password", PWD), 401);
        String fresh = api.login("s3@test.edu", temp);
        api.post(fresh, "/api/auth/change-password", Map.of("currentPassword", "nope", "newPassword", PWD), 400);
        api.post(fresh, "/api/auth/change-password", Map.of("currentPassword", temp, "newPassword", PWD), 204);
        api.login("s3@test.edu", PWD);

        // Super Admin is protected; nobody can deactivate themselves
        JsonNode me = api.get(superAdmin, "/api/auth/me", 200).body();
        api.patch(admin, "/api/users/" + me.path("id").asLong() + "/status", Map.of("active", false), 403);
        api.patch(superAdmin, "/api/users/" + me.path("id").asLong() + "/status", Map.of("active", false), 400);
    }

    @Test @Order(91)
    void m1_permissionsAreDataNotCode() {
        JsonNode roles = api.get(superAdmin, "/api/roles", 200).body();
        JsonNode studentRole = StreamSupport.stream(roles.spliterator(), false)
                .filter(r -> r.path("name").asString().equals("STUDENT")).findFirst().orElseThrow();
        long roleId = studentRole.path("id").asLong();
        List<String> original = texts(studentRole.path("permissions"));

        api.put(principal, "/api/roles/" + roleId + "/permissions", Map.of("codes", List.of()), 403);
        api.put(superAdmin, "/api/roles/" + roleId + "/permissions", Map.of("codes", List.of("not.a.permission")), 400);
        List<String> reduced = original.stream().filter(c -> !c.equals("leave.apply")).toList();
        api.put(superAdmin, "/api/roles/" + roleId + "/permissions", Map.of("codes", reduced), 200);
        // takes effect on the very next request (permissions are loaded per request)
        api.post(s2, "/api/leaves", Map.of("type", "LEAVE", "fromDate", "2026-12-28", "toDate", "2026-12-28", "reason", "Medical appointment"), 403);
        api.put(superAdmin, "/api/roles/" + roleId + "/permissions", Map.of("codes", original), 200);
        api.post(s2, "/api/leaves", Map.of("type", "LEAVE", "fromDate", "2026-12-28", "toDate", "2026-12-28", "reason", "Medical appointment"), 201);
    }

    @Test @Order(92)
    void m8_auditLogIsDepartmentScoped() {
        JsonNode cse = api.get(hodCse, "/api/audit-logs", 200).body();
        assertThat(cse.size()).isGreaterThan(5);
        cse.forEach(a -> assertThat(a.path("departmentId").asLong()).isEqualTo(cseId));
        JsonNode all = api.get(superAdmin, "/api/audit-logs", 200).body();
        assertThat(all.size()).isGreaterThan(cse.size());
        List<String> actions = new ArrayList<>();
        all.forEach(a -> actions.add(a.path("action").asString()));
        assertThat(actions).contains("USER_CREATED", "USERS_IMPORTED", "TIMETABLE_APPROVED", "SUBSTITUTE_ASSIGNED",
                "LEAVE_APPROVED", "ROLE_PERMISSIONS_CHANGED", "USER_DEACTIVATED", "PASSWORD_RESET");
        api.get(f1, "/api/audit-logs", 403);
    }

    @Test @Order(93)
    void m5_reopenApprovedTimetableNotifiesClass() throws Exception {
        api.post(hodCse, "/api/timetables/" + ttA + "/reopen", null, 200);
        assertThat(notificationTypes(s2)).contains("TIMETABLE_CHANGED");
        // students no longer see an unapproved timetable
        assertThat(api.get(s2, "/api/timetables/me/week", 200).body().size()).isZero();
        // removing an entry keeps attendance history (session keeps its own class/subject/slot copy)
        api.put(hodCse, "/api/timetables/" + ttA + "/entries", Map.of("entries", List.of(
                entry("WEDNESDAY", slot2, osId, f2Id, "A-301"))), 200);
        assertThat(api.get(s2, "/api/attendance/me", 200).body().get(0).path("conducted").asLong()).isEqualTo(2);
        mvc.perform(post("/api/timetables/" + ttA + "/submit").header("Authorization", "Bearer " + hodCse))
                .andExpect(r -> assertThat(r.getResponse().getStatus()).isEqualTo(200));
    }

    // ===================================================================== helpers

    static Map<String, Object> user(String name, String email, String role, Long deptId, String password) {
        Map<String, Object> m = new java.util.HashMap<>();
        m.put("name", name);
        m.put("email", email);
        m.put("role", role);
        if (deptId != null) m.put("departmentId", deptId);
        if (password != null) m.put("password", password);
        return m;
    }

    static Map<String, Object> subject(long deptId, int sem, String name, String code) {
        return Map.of("departmentId", deptId, "semester", sem, "name", name, "code", code, "credits", 4, "type", "THEORY");
    }

    static Map<String, Object> entry(String day, long slotId, long subjectId, long facultyId, String room) {
        return Map.of("day", day, "slotId", slotId, "subjectId", subjectId, "facultyId", facultyId, "room", room);
    }

    static Map<String, Object> mark(long entryId, String date, Map<Long, String> statuses) {
        List<Map<String, Object>> recs = new ArrayList<>();
        statuses.forEach((id, st) -> recs.add(Map.of("studentId", id, "status", st)));
        return Map.of("entryId", entryId, "date", date, "records", recs);
    }

    List<String> notificationTypes(String token) {
        List<String> types = new ArrayList<>();
        api.get(token, "/api/notifications", 200).body().path("items").forEach(n -> types.add(n.path("type").asString()));
        return types;
    }

    static List<String> texts(JsonNode arr) {
        List<String> out = new ArrayList<>();
        arr.forEach(n -> out.add(n.asString()));
        return out;
    }
}
