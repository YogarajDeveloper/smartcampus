package com.smartcampus.backend.flow;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;

import com.smartcampus.backend.support.Api;
import com.smartcampus.backend.support.Api.Res;
import com.smartcampus.backend.support.TestClockConfig;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.test.web.servlet.MockMvc;

/** Field-level validation: every bad input returns 400 with a message per field and nothing is written. */
@SpringBootTest
@AutoConfigureMockMvc
@Import(TestClockConfig.class)
class ValidationIntegrationTest {
    @Autowired MockMvc mvc;
    Api api;
    String sa;

    @BeforeEach
    void setUp() {
        api = new Api(mvc);
        sa = api.login("superadmin@test.edu", "Admin@123");
    }

    @Test
    void loginValidation() {
        Res r = api.post(null, "/api/auth/login", Map.of("email", "not-an-email", "password", ""), 400);
        assertThat(r.field("email")).isEqualTo("Enter a valid email address");
        assertThat(r.field("password")).isEqualTo("Password is required");
        assertThat(api.post(null, "/api/auth/login", "{bad json", 400).message()).contains("Malformed");
    }

    @Test
    void createUserFieldRules() {
        Map<String, Object> m = new HashMap<>();
        m.put("name", "J");
        m.put("email", "bad");
        m.put("phone", "abc");
        m.put("password", "short");
        m.put("role", "");
        Res r = api.post(sa, "/api/users", m, 400);
        assertThat(r.body().path("fieldErrors").propertyNames()).contains("name", "email", "phone", "password", "role");
        assertThat(r.field("password")).contains("uppercase");

        Map<String, Object> badName = Map.of("name", "Robert'); DROP TABLE--", "email", "x@test.edu", "role", "ADMIN");
        assertThat(api.post(sa, "/api/users", badName, 400).field("name")).contains("letters");
        Map<String, Object> unknownRole = Map.of("name", "Valid Name", "email", "y@test.edu", "role", "WIZARD");
        assertThat(api.post(sa, "/api/users", unknownRole, 400).field("role")).contains("Unknown role");
        Map<String, Object> studentNoProfile = Map.of("name", "Valid Name", "email", "z@test.edu", "role", "STUDENT");
        Res sp = api.post(sa, "/api/users", studentNoProfile, 400);
        assertThat(sp.message()).contains("Roll number is required");
        Map<String, Object> futureJoin = Map.of("name", "Valid Name", "email", "w@test.edu", "role", "ADMIN", "joiningDate", "2999-01-01");
        assertThat(api.post(sa, "/api/users", futureJoin, 400).field("joiningDateValid")).contains("future");
    }

    @Test
    void setupFieldRules() {
        Res ay = api.post(sa, "/api/academic-years", Map.of("label", "2025-27", "startDate", "2025-06-01", "endDate", "2025-05-01"), 400);
        assertThat(ay.field("labelConsistent")).contains("consecutive");
        assertThat(ay.field("rangeValid")).contains("after start");
        assertThat(api.post(sa, "/api/academic-years", Map.of("label", "25-26", "startDate", "2025-06-01", "endDate", "2026-05-31"), 400)
                .field("label")).contains("2025-26");

        assertThat(api.post(sa, "/api/departments", Map.of("name", "X", "code", "cs1"), 400).body().path("fieldErrors").propertyNames())
                .contains("name", "code");

        Res cls = api.post(sa, "/api/classes", Map.of("departmentId", 1, "year", 2, "section", "a", "semester", 7), 400);
        assertThat(cls.field("semesterInYear")).contains("2N-1");
        assertThat(cls.field("section")).contains("uppercase");
        assertThat(api.post(sa, "/api/classes", Map.of("departmentId", 1, "year", 5, "section", "A", "semester", 9), 400)
                .body().path("fieldErrors").propertyNames()).contains("year", "semester");

        Res subj = api.post(sa, "/api/subjects", Map.of("departmentId", 1, "semester", 1, "name", "Maths", "code", "math-1", "credits", 9, "type", "THEORY"), 400);
        assertThat(subj.body().path("fieldErrors").propertyNames()).contains("code", "credits");
        assertThat(api.post(sa, "/api/subjects", Map.of("departmentId", 1, "semester", 1, "name", "Maths", "code", "MA101", "credits", 3, "type", "SEMINAR"), 400)
                .message()).contains("Malformed");

        assertThat(api.post(sa, "/api/slots", Map.of("slotNo", 1, "startTime", "10:00", "endTime", "09:00"), 400).field("timeValid")).contains("after start");
        assertThat(api.post(sa, "/api/slots", Map.of("slotNo", 1, "startTime", "25:00", "endTime", "26:00"), 400).message()).contains("Malformed");
    }

    @Test
    void timetableAttendanceLeaveRules() {
        Res e = api.put(sa, "/api/timetables/1/entries", Map.of("entries", List.of(Map.of("day", "SUNDAY", "slotId", 1, "subjectId", 1, "facultyId", 1, "room", ""))), 400);
        assertThat(e.body().path("fieldErrors").propertyNames()).contains("entries[0].workingDay", "entries[0].room");
        assertThat(api.put(sa, "/api/timetables/1/entries", Map.of("entries", List.of(Map.of("day", "FUNDAY", "slotId", 1, "subjectId", 1, "facultyId", 1, "room", "A"))), 400)
                .message()).contains("Malformed");

        Res m = api.post(sa, "/api/attendance/mark", Map.of("date", "2026-12-16", "records", List.of(Map.of("studentId", 1))), 400);
        assertThat(m.body().path("fieldErrors").propertyNames()).contains("entryId", "records[0].status");

        Res l = api.post(sa, "/api/leaves", Map.of("type", "OD", "fromDate", "2026-12-20", "toDate", "2026-12-10", "reason", "abc"), 400);
        assertThat(l.body().path("fieldErrors").propertyNames()).contains("rangeValid", "reason");
        Res span = api.post(sa, "/api/leaves", Map.of("type", "LEAVE", "fromDate", "2026-12-01", "toDate", "2027-02-01", "reason", "Long trip abroad"), 400);
        assertThat(span.field("spanValid")).contains("30 days");
    }

    @Test
    void wrongTypesAndUnknownEndpoints() throws Exception {
        assertThat(api.get(sa, "/api/users/abc", 400).status()).isEqualTo(400);
        api.get(sa, "/api/nope", 404);
        api.get(sa, "/api/attendance/roster?entryId=1", 400); // missing date param
        mvc.perform(post("/api/users/import").header("Authorization", "Bearer " + sa).param("role", "STUDENT"))
                .andExpect(r -> assertThat(r.getResponse().getStatus()).isEqualTo(415));
        api.call(org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete("/api/auth/me"), sa, null, 405);
    }
}
