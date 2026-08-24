package com.libraryapp.membership.internal;

import com.libraryapp.platform.common.ApiException;
import java.io.ByteArrayInputStream;
import java.io.InputStreamReader;
import java.io.Reader;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVParser;
import org.apache.commons.csv.CSVRecord;
import org.springframework.stereotype.Service;

/**
 * Parses an uploaded CSV (header row + data rows) into per-row field maps. Many libraries start
 * from a spreadsheet, so header names map directly to field keys (fullName, primaryMobile, …).
 */
@Service
public class CsvMemberImporter {

  public List<Map<String, Object>> parse(byte[] csv) {
    CSVFormat format =
        CSVFormat.DEFAULT
            .builder()
            .setHeader()
            .setSkipHeaderRecord(true)
            .setTrim(true)
            .setIgnoreEmptyLines(true)
            .build();
    try (Reader reader =
            new InputStreamReader(new ByteArrayInputStream(csv), StandardCharsets.UTF_8);
        CSVParser parser = CSVParser.parse(reader, format)) {
      List<Map<String, Object>> rows = new ArrayList<>();
      for (CSVRecord record : parser) {
        rows.add(new LinkedHashMap<>(record.toMap()));
      }
      return rows;
    } catch (Exception e) {
      throw ApiException.badRequest("Could not parse CSV: " + e.getMessage());
    }
  }
}
