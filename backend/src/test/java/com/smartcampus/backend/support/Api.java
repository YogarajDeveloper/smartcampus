package com.smartcampus.backend.support;

import java.util.Map;
import org.springframework.http.MediaType;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.test.web.servlet.request.AbstractMockHttpServletRequestBuilder;
import org.springframework.test.web.servlet.request.MockMvcRequestBuilders;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Small fluent HTTP helper over MockMvc that asserts the status and returns parsed JSON. */
public class Api {
    public static final JsonMapper JSON = JsonMapper.builder().build();
    private final MockMvc mvc;

    public Api(MockMvc mvc) {
        this.mvc = mvc;
    }

    public record Res(int status, JsonNode body, byte[] raw, String contentType) {
        public String message() { return body == null ? null : body.path("message").asString(); }
        public String field(String name) { return body.path("fieldErrors").path(name).asString(); }
    }

    public String login(String email, String password) {
        Res r = call(MockMvcRequestBuilders.post("/api/auth/login"), null, Map.of("email", email, "password", password), 200);
        return r.body().path("accessToken").asString();
    }

    public Res get(String token, String url, int expected) { return call(MockMvcRequestBuilders.get(url), token, null, expected); }
    public Res post(String token, String url, Object body, int expected) { return call(MockMvcRequestBuilders.post(url), token, body, expected); }
    public Res put(String token, String url, Object body, int expected) { return call(MockMvcRequestBuilders.put(url), token, body, expected); }
    public Res patch(String token, String url, Object body, int expected) { return call(MockMvcRequestBuilders.patch(url), token, body, expected); }
    public Res delete(String token, String url, int expected) { return call(MockMvcRequestBuilders.delete(url), token, null, expected); }

    public Res upload(String token, String url, String filename, String csv, Map<String, String> params, int expected) {
        var b = MockMvcRequestBuilders.multipart(url).file(new MockMultipartFile("file", filename, "text/csv", csv.getBytes()));
        params.forEach(b::param);
        return call(b, token, null, expected);
    }

    public Res call(AbstractMockHttpServletRequestBuilder<?> b, String token, Object body, int expected) {
        try {
            if (token != null) b.header("Authorization", "Bearer " + token);
            if (body != null) b.contentType(MediaType.APPLICATION_JSON).content(body instanceof String s ? s : JSON.writeValueAsString(body));
            MvcResult res = mvc.perform(b).andReturn();
            int status = res.getResponse().getStatus();
            byte[] raw = res.getResponse().getContentAsByteArray();
            String ct = res.getResponse().getContentType();
            JsonNode node = null;
            if (raw.length > 0 && ct != null && ct.contains("json")) node = JSON.readTree(raw);
            if (status != expected) {
                throw new AssertionError("Expected HTTP " + expected + " but got " + status + " for "
                        + res.getRequest().getMethod() + " " + res.getRequest().getRequestURI() + "\n" + new String(raw));
            }
            return new Res(status, node, raw, ct);
        } catch (AssertionError e) {
            throw e;
        } catch (Exception e) {
            throw new RuntimeException(e);
        }
    }
}
