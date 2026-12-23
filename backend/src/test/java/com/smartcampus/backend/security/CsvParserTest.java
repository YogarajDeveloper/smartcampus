package com.smartcampus.backend.security;

import static org.assertj.core.api.Assertions.assertThat;

import com.smartcampus.backend.service.CsvTestAccess;
import java.io.ByteArrayInputStream;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class CsvParserTest {
    @Test
    void handlesQuotesEscapesBomAndBlankLines() {
        String csv = "\uFEFFName,Email,Roll No\n\"Reddy, Ishaan\",a@x.com,R1\n\n\"He said \"\"hi\"\"\",b@x.com,R2\nShort\n";
        List<Map<String, String>> rows = CsvTestAccess.parse(new ByteArrayInputStream(csv.getBytes(StandardCharsets.UTF_8)));
        assertThat(rows).hasSize(3);
        assertThat(rows.get(0)).containsEntry("name", "Reddy, Ishaan").containsEntry("roll_no", "R1");
        assertThat(rows.get(1)).containsEntry("name", "He said \"hi\"");
        assertThat(rows.get(2)).containsEntry("name", "Short").containsEntry("email", "");
    }
}
