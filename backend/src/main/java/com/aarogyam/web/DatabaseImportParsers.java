package com.aarogyam.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilderFactory;
import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * Parses uploaded backup archives (.zip CSV bundles and .xml dumps) into the same
 * normalized Map structure used by JSON backup preview and transactional import.
 */
final class DatabaseImportParsers {
    private static final Pattern SQL_TABLE_REF = Pattern.compile(
            "\\b(?:INTO|FROM|TABLE(?:\\s+ONLY)?(?:\\s+IF\\s+EXISTS)?)\\s+(\"[^\"]+\"|[a-zA-Z_][a-zA-Z0-9_]*)\\s*\\.\\s*(\"[^\"]+\"|[a-zA-Z_][a-zA-Z0-9_]*)",
            Pattern.CASE_INSENSITIVE);

    private static final List<Pattern> BLOCKED_SQL_PATTERNS = List.of(
            Pattern.compile("\\bDROP\\s+DATABASE\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bALTER\\s+SYSTEM\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bCOPY\\b[\\s\\S]*\\bPROGRAM\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bCREATE\\s+(?:ROLE|USER)\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bALTER\\s+(?:ROLE|USER)\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bDROP\\s+(?:ROLE|USER)\\b", Pattern.CASE_INSENSITIVE),
            Pattern.compile("\\bpg_read_file\\b|\\bpg_write_file\\b|\\bpg_ls_dir\\b", Pattern.CASE_INSENSITIVE));

    private DatabaseImportParsers() {}

    static String detectFileFormat(String fileName, byte[] bytes) {
        String lower = fileName != null ? fileName.trim().toLowerCase() : "";
        if (lower.endsWith(".sql")) return "SQL";
        if (lower.endsWith(".json")) return "JSON";
        if (lower.endsWith(".zip")) return "CSV_ZIP";
        if (lower.endsWith(".xml")) return "XML";

        // Content fallback
        if (bytes.length >= 2 && bytes[0] == 'P' && bytes[1] == 'K') return "CSV_ZIP";
        String head = new String(bytes, 0, Math.min(bytes.length, 200), StandardCharsets.UTF_8).trim();
        if (head.startsWith("{")) return "JSON";
        if (head.startsWith("<?xml") || head.startsWith("<aarogyam-database")) return "XML";
        return "SQL";
    }

    static String checkBlockedSql(String stmt) {
        for (Pattern p : BLOCKED_SQL_PATTERNS) {
            if (p.matcher(stmt).find()) {
                return "Blocked unsafe SQL statement matching: " + p.pattern();
            }
        }
        return null;
    }

    static boolean isTransactionControl(String stmt) {
        String up = stmt.trim().toUpperCase();
        return up.equals("BEGIN") || up.equals("BEGIN TRANSACTION") || up.equals("START TRANSACTION")
                || up.equals("COMMIT") || up.equals("COMMIT TRANSACTION")
                || up.equals("END") || up.equals("END TRANSACTION")
                || up.equals("ROLLBACK") || up.equals("ROLLBACK TRANSACTION");
    }

    static boolean touchesExcludedTable(String stmt, Set<String> excludedTables) {
        Matcher m = SQL_TABLE_REF.matcher(stmt);
        while (m.find()) {
            String schema = unquote(m.group(1)).toLowerCase();
            String table = unquote(m.group(2)).toLowerCase();
            if (excludedTables.contains(schema + "." + table)) {
                return true;
            }
        }
        return false;
    }

    static Set<String> extractSqlTables(String stmt) {
        Set<String> tables = new LinkedHashSet<>();
        Matcher m = SQL_TABLE_REF.matcher(stmt);
        while (m.find()) {
            String schema = unquote(m.group(1)).toLowerCase();
            String table = unquote(m.group(2)).toLowerCase();
            tables.add(schema + "." + table);
        }
        return tables;
    }

    static String classifySql(String stmt) {
        String up = stmt.trim().toUpperCase();
        if (up.startsWith("CREATE SCHEMA")) return "CREATE_SCHEMA";
        if (up.startsWith("DROP TABLE")) return "DROP_TABLE";
        if (up.startsWith("CREATE TABLE")) return "CREATE_TABLE";
        if (up.startsWith("CREATE SEQUENCE")) return "CREATE_SEQUENCE";
        if (up.startsWith("ALTER SEQUENCE")) return "ALTER_SEQUENCE";
        if (up.startsWith("CREATE UNIQUE INDEX") || up.startsWith("CREATE INDEX")) return "CREATE_INDEX";
        if (up.startsWith("DROP INDEX")) return "DROP_INDEX";
        if (up.startsWith("ALTER TABLE")) return "ALTER_TABLE";
        if (up.startsWith("TRUNCATE")) return "TRUNCATE";
        if (up.startsWith("DELETE")) return "DELETE";
        if (up.startsWith("INSERT")) return "INSERT";
        if (up.startsWith("UPDATE")) return "UPDATE";
        if (up.startsWith("SELECT SETVAL")) return "SEQUENCE_RESET";
        if (up.startsWith("SET ")) return "SET";
        return "OTHER";
    }

    private static String unquote(String s) {
        if (s.length() >= 2 && s.startsWith("\"") && s.endsWith("\"")) {
            return s.substring(1, s.length() - 1).replace("\"\"", "\"");
        }
        return s;
    }

    @SuppressWarnings("unchecked")
    static Map<String, Object> parseCsvZip(byte[] bytes, ObjectMapper objectMapper) throws IOException {
        Map<String, byte[]> entries = new LinkedHashMap<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(bytes), StandardCharsets.UTF_8)) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if (entry.isDirectory()) continue;
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int len;
                while ((len = zis.read(buf)) > 0) {
                    out.write(buf, 0, len);
                }
                entries.put(entry.getName(), out.toByteArray());
                zis.closeEntry();
            }
        }

        byte[] manifestBytes = entries.get("manifest.json");
        if (manifestBytes == null) {
            throw new IllegalArgumentException("Invalid CSV ZIP archive: missing manifest.json.");
        }
        Map<String, Object> manifest = objectMapper.readValue(
                new String(manifestBytes, StandardCharsets.UTF_8), Map.class);
        if (!"aarogyam-db-csv-zip".equals(manifest.get("format"))) {
            throw new IllegalArgumentException("Invalid CSV ZIP archive: unexpected format.");
        }

        Map<String, Object> data = new LinkedHashMap<>();
        List<Map<String, Object>> tablesList = manifest.get("tables") instanceof List<?> l
                ? (List<Map<String, Object>>) l
                : List.of();

        for (Map<String, Object> tm : tablesList) {
            String schema = String.valueOf(tm.get("schema"));
            String table = String.valueOf(tm.get("table"));
            String file = String.valueOf(tm.get("file"));
            byte[] csvBytes = entries.get(file);
            if (csvBytes == null) continue;

            List<List<String>> parsedRows = parseCsv(new String(csvBytes, StandardCharsets.UTF_8));
            if (parsedRows.isEmpty()) continue;
            List<String> headers = parsedRows.get(0);
            List<Map<String, Object>> rowMaps = new ArrayList<>();
            for (int r = 1; r < parsedRows.size(); r++) {
                List<String> vals = parsedRows.get(r);
                Map<String, Object> row = new LinkedHashMap<>();
                for (int c = 0; c < headers.size(); c++) {
                    String v = c < vals.size() ? vals.get(c) : "";
                    row.put(headers.get(c), v.isEmpty() ? null : v);
                }
                rowMaps.add(row);
            }

            Map<String, Object> tObj = new LinkedHashMap<>();
            tObj.put("columnTypes", Map.of());
            tObj.put("rowCount", rowMaps.size());
            tObj.put("rows", rowMaps);
            ((Map<String, Object>) data.computeIfAbsent(schema, k -> new LinkedHashMap<String, Object>()))
                    .put(table, tObj);
        }

        Map<String, Object> normalized = new LinkedHashMap<>();
        normalized.put("format", "aarogyam-db-csv-zip");
        normalized.put("version", manifest.getOrDefault("version", 1));
        normalized.put("exportedAt", manifest.getOrDefault("exportedAt", ""));
        normalized.put("exportedBy", manifest.getOrDefault("exportedBy", ""));
        normalized.put("sourceMode", manifest.getOrDefault("sourceMode", ""));
        normalized.put("data", data);
        return normalized;
    }

    static Map<String, Object> parseXml(byte[] bytes) {
        try {
            DocumentBuilderFactory dbf = DocumentBuilderFactory.newInstance();
            dbf.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
            dbf.setFeature("http://apache.org/xml/features/disallow-doctype-decl", true);
            dbf.setFeature("http://xml.org/sax/features/external-general-entities", false);
            dbf.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
            dbf.setExpandEntityReferences(false);

            Document doc = dbf.newDocumentBuilder().parse(new ByteArrayInputStream(bytes));
            Element root = doc.getDocumentElement();
            if (!"aarogyam-database".equals(root.getTagName())) {
                throw new IllegalArgumentException("Invalid XML backup: root element must be <aarogyam-database>.");
            }

            Map<String, Object> data = new LinkedHashMap<>();
            NodeList schemaNodes = root.getChildNodes();
            for (int i = 0; i < schemaNodes.getLength(); i++) {
                Node sn = schemaNodes.item(i);
                if (!(sn instanceof Element schemaEl) || !"schema".equals(schemaEl.getTagName())) continue;
                String schemaName = schemaEl.getAttribute("name");
                Map<String, Object> tableMap = new LinkedHashMap<>();

                NodeList tableNodes = schemaEl.getChildNodes();
                for (int j = 0; j < tableNodes.getLength(); j++) {
                    Node tn = tableNodes.item(j);
                    if (!(tn instanceof Element tableEl) || !"table".equals(tableEl.getTagName())) continue;
                    String tableName = tableEl.getAttribute("name");
                    List<Map<String, Object>> rows = new ArrayList<>();
                    Map<String, String> colTypes = new LinkedHashMap<>();

                    NodeList rowNodes = tableEl.getChildNodes();
                    for (int k = 0; k < rowNodes.getLength(); k++) {
                        Node rn = rowNodes.item(k);
                        if (!(rn instanceof Element rowEl) || !"row".equals(rowEl.getTagName())) continue;
                        Map<String, Object> row = new LinkedHashMap<>();
                        NodeList colNodes = rowEl.getChildNodes();
                        for (int m = 0; m < colNodes.getLength(); m++) {
                            Node cn = colNodes.item(m);
                            if (!(cn instanceof Element colEl) || !"col".equals(colEl.getTagName())) continue;
                            String colName = colEl.getAttribute("name");
                            String typeAttr = colEl.getAttribute("type");
                            if (!typeAttr.isEmpty()) colTypes.putIfAbsent(colName, typeAttr);
                            boolean isNull = "true".equalsIgnoreCase(colEl.getAttribute("null"));
                            row.put(colName, isNull ? null : colEl.getTextContent());
                        }
                        rows.add(row);
                    }

                    Map<String, Object> tObj = new LinkedHashMap<>();
                    tObj.put("columnTypes", colTypes);
                    tObj.put("rowCount", rows.size());
                    tObj.put("rows", rows);
                    tableMap.put(tableName, tObj);
                }
                data.put(schemaName, tableMap);
            }

            Map<String, Object> normalized = new LinkedHashMap<>();
            normalized.put("format", "aarogyam-db-xml");
            normalized.put("version", root.getAttribute("version"));
            normalized.put("exportedAt", root.getAttribute("exportedAt"));
            normalized.put("exportedBy", root.getAttribute("exportedBy"));
            normalized.put("sourceMode", root.getAttribute("sourceMode"));
            normalized.put("data", data);
            return normalized;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Could not parse XML backup file: " + ex.getMessage());
        }
    }

    private static List<List<String>> parseCsv(String text) {
        List<List<String>> rows = new ArrayList<>();
        List<String> curRow = new ArrayList<>();
        StringBuilder curField = new StringBuilder();
        boolean inQuotes = false;
        int n = text.length();
        int i = 0;
        // Strip UTF-8 BOM if present
        if (n > 0 && text.charAt(0) == '\uFEFF') i = 1;

        while (i < n) {
            char c = text.charAt(i);
            if (inQuotes) {
                if (c == '"') {
                    if (i + 1 < n && text.charAt(i + 1) == '"') {
                        curField.append('"');
                        i += 2;
                    } else {
                        inQuotes = false;
                        i++;
                    }
                } else {
                    curField.append(c);
                    i++;
                }
            } else {
                if (c == '"' && curField.isEmpty()) {
                    inQuotes = true;
                    i++;
                } else if (c == ',') {
                    curRow.add(curField.toString());
                    curField.setLength(0);
                    i++;
                } else if (c == '\r' || c == '\n') {
                    curRow.add(curField.toString());
                    curField.setLength(0);
                    rows.add(curRow);
                    curRow = new ArrayList<>();
                    if (c == '\r' && i + 1 < n && text.charAt(i + 1) == '\n') {
                        i += 2;
                    } else {
                        i++;
                    }
                } else {
                    curField.append(c);
                    i++;
                }
            }
        }
        if (!curField.isEmpty() || !curRow.isEmpty()) {
            curRow.add(curField.toString());
            rows.add(curRow);
        }
        return rows;
    }
}
