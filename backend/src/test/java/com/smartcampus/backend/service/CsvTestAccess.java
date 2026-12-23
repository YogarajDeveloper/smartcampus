package com.smartcampus.backend.service;

import java.io.InputStream;
import java.util.List;
import java.util.Map;

/** Exposes the package-private CSV parser to tests in other packages. */
public final class CsvTestAccess {
    private CsvTestAccess() {}

    public static List<Map<String, String>> parse(InputStream in) {
        return UserService.parseCsv(in);
    }
}
