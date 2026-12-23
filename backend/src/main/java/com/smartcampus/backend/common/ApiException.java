package com.smartcampus.backend.common;

import java.util.List;
import java.util.Map;
import lombok.Getter;
import org.springframework.http.HttpStatus;

/** Business-rule failure mapped to an HTTP status by {@link GlobalExceptionHandler}. */
@Getter
public class ApiException extends RuntimeException {
    private final HttpStatus status;
    private final List<?> details;
    private final Map<String, String> fieldErrors;

    public ApiException(HttpStatus status, String message) {
        this(status, message, List.of());
    }

    public ApiException(HttpStatus status, String message, List<?> details) {
        super(message);
        this.status = status;
        this.details = details == null ? List.of() : details;
        this.fieldErrors = Map.of();
    }

    private ApiException(HttpStatus status, String message, Map<String, String> fieldErrors) {
        super(message);
        this.status = status;
        this.details = List.of();
        this.fieldErrors = fieldErrors;
    }

    /** A single field-level error, e.g. duplicate email. */
    public static ApiException field(HttpStatus status, String field, String message) {
        return new ApiException(status, message, Map.of(field, message));
    }

    public static ApiException badRequest(String msg) { return new ApiException(HttpStatus.BAD_REQUEST, msg); }
    public static ApiException notFound(String what) { return new ApiException(HttpStatus.NOT_FOUND, what + " not found"); }
    public static ApiException conflict(String msg) { return new ApiException(HttpStatus.CONFLICT, msg); }
    public static ApiException forbidden(String msg) { return new ApiException(HttpStatus.FORBIDDEN, msg); }
    public static ApiException unauthorized(String msg) { return new ApiException(HttpStatus.UNAUTHORIZED, msg); }
}
