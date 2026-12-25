package com.aarogyam.web;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStreamWriter;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Time;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.*;
import java.util.stream.Collectors;
import java.util.zip.ZipEntry;
import java.util.zip.ZipOutputStream;

/**
 * Generates full PostgreSQL exports in multiple formats:
 * - SQL (.sql): DROP TABLE, CREATE SCHEMA, CREATE TABLE, PRIMARY/UNIQUE/CHECK constraints,
 *   INSERT INTO (with BYTEA base64 decode & proper escaping), ALTER TABLE FOREIGN KEY,
 *   CREATE INDEX, and sequence setval() resets.
 * - SQL Data-Only (.sql): DELETE FROM + INSERT INTO + setval() resets.
 * - CSV ZIP (.zip): One UTF-8 CSV file per table + manifest.json.
 * - XML (.xml): Structured XML archive with Base64 binary values.
 */
final class DatabaseExportFormats {
    record ColumnDef(
            String name,
            String dataType,
            String udtName,
            String udtSchema,
            Integer charMaxLen,
            Integer numPrecision,
            Integer numScale,
            boolean nullable,
            String columnDefault,
            boolean identity,
            String identityGeneration,
            boolean generated,
            String generationExpr) {}

    record ConstraintDef(String name, String type, String definition) {}
    record IndexDef(String name, String definition) {}
    record TableKey(String schema, String table) {
        String qualified() { return quoteIdent(schema) + "." + quoteIdent(table); }
        String plain() { return schema + "." + table; }
    }

    record SqlExportOptions(
            boolean includeDrop,
            boolean includeCreate,
            boolean includeDelete,
            boolean includeInsert,
            boolean includeIndexes,
            boolean includeForeignKeys,
            boolean includeSequences,
            boolean includeTransaction) {
        static SqlExportOptions full() {
            return new SqlExportOptions(true, true, false, true, true, true, true, true);
        }
        static SqlExportOptions dataOnly() {
            return new SqlExportOptions(false, false, true, true, false, false, true, true);
        }
    }

    record ExportStats(int tableCount, long rowCount, long indexCount, long constraintCount) {}
    record ExportPayload(byte[] bytes, String contentType, String extension, ExportStats stats) {}

    private DatabaseExportFormats() {}

    static ExportPayload buildSql(
            Connection conn,
            List<String> schemas,
            Set<String> excludedTables,
            String exportedBy,
            String sourceMode,
            SqlExportOptions opts) throws SQLException {
        StringBuilder sb = new StringBuilder(64 * 1024);
        sb.append("-- =========================================================================\n");
        sb.append("-- Aarogyam Diagnostic Centre - Full PostgreSQL Database Dump (.sql)\n");
        sb.append("-- Exported At : ").append(Instant.now()).append('\n');
        sb.append("-- Exported By : ").append(exportedBy).append('\n');
        sb.append("-- Source Mode : ").append(sourceMode).append('\n');
        sb.append("-- Schemas     : ").append(String.join(", ", schemas)).append('\n');
        sb.append("-- Options     : DROP=").append(opts.includeDrop())
                .append(", CREATE=").append(opts.includeCreate())
                .append(", DELETE=").append(opts.includeDelete())
                .append(", INSERT=").append(opts.includeInsert())
                .append(", INDEX=").append(opts.includeIndexes())
                .append(", FK=").append(opts.includeForeignKeys())
                .append(", SEQ=").append(opts.includeSequences()).append('\n');
        sb.append("-- =========================================================================\n\n");

        List<TableKey> allTables = new ArrayList<>();
        for (String schema : schemas) {
            for (String table : listTables(conn, schema, excludedTables)) {
                allTables.add(new TableKey(schema, table));
            }
        }

        List<TableKey> insertOrder = sortByForeignKeys(conn, allTables);
        List<TableKey> dropOrder = new ArrayList<>(insertOrder);
        Collections.reverse(dropOrder);

        Map<TableKey, List<ColumnDef>> colsByTable = new LinkedHashMap<>();
        Map<TableKey, List<ConstraintDef>> constraintsByTable = new LinkedHashMap<>();
        Map<TableKey, List<IndexDef>> indexesByTable = new LinkedHashMap<>();
        Map<TableKey, List<String>> pkByTable = new LinkedHashMap<>();
        List<String> fkStatements = new ArrayList<>();
        long indexCount = 0;
        long constraintCount = 0;

        for (TableKey key : insertOrder) {
            colsByTable.put(key, listColumns(conn, key.schema(), key.table()));
            List<ConstraintDef> cons = listConstraints(conn, key.schema(), key.table());
            constraintsByTable.put(key, cons);
            pkByTable.put(key, listPrimaryKeyColumns(conn, key.schema(), key.table()));
            indexesByTable.put(key, listNonConstraintIndexes(conn, key.schema(), key.table()));
            for (ConstraintDef c : cons) {
                constraintCount++;
                if ("f".equals(c.type())) {
                    fkStatements.add("ALTER TABLE ONLY " + key.qualified()
                            + " ADD CONSTRAINT " + quoteIdent(c.name()) + " " + c.definition() + ";");
                }
            }
            indexCount += indexesByTable.get(key).size();
        }

        if (opts.includeTransaction()) {
            sb.append("BEGIN;\n\n");
        }
        sb.append("SET client_encoding = 'UTF8';\n");
        sb.append("SET standard_conforming_strings = on;\n\n");

        if (opts.includeCreate()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 1. Schemas\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (String schema : schemas) {
                sb.append("CREATE SCHEMA IF NOT EXISTS ").append(quoteIdent(schema)).append(";\n");
            }
            sb.append('\n');
        }

        if (opts.includeDrop()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 2. Drop Existing Tables (reverse FK dependency order)\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (TableKey key : dropOrder) {
                sb.append("DROP TABLE IF EXISTS ").append(key.qualified()).append(" CASCADE;\n");
            }
            sb.append('\n');
        }

        if (opts.includeCreate()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 3. Sequences & Create Tables\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (String schema : schemas) {
                for (String seqSql : listStandaloneSequences(conn, schema, excludedTables)) {
                    sb.append(seqSql).append('\n');
                }
            }
            for (TableKey key : insertOrder) {
                sb.append(buildCreateTableSql(key, colsByTable.get(key), constraintsByTable.get(key)));
                sb.append("\n");
                for (ColumnDef c : colsByTable.get(key)) {
                    String seqName = findSerialSequence(conn, key, c.name());
                    if (seqName != null && !seqName.isBlank()) {
                        sb.append("ALTER SEQUENCE ").append(seqName)
                                .append(" OWNED BY ").append(key.qualified())
                                .append('.').append(quoteIdent(c.name())).append(";\n");
                    }
                }
                sb.append('\n');
            }
        }

        if (opts.includeDelete() && !opts.includeDrop()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- Clear Existing Data (reverse FK dependency order)\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (TableKey key : dropOrder) {
                sb.append("DELETE FROM ").append(key.qualified()).append(";\n");
            }
            sb.append('\n');
        }

        long totalRows = 0;
        if (opts.includeInsert()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 4. Table Data (INSERT statements)\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (TableKey key : insertOrder) {
                List<ColumnDef> writableCols = colsByTable.get(key).stream()
                        .filter(c -> !c.generated())
                        .toList();
                if (writableCols.isEmpty()) continue;

                boolean hasAlwaysIdentity = writableCols.stream()
                        .anyMatch(c -> c.identity() && "ALWAYS".equalsIgnoreCase(c.identityGeneration()));
                String colNames = writableCols.stream()
                        .map(c -> quoteIdent(c.name()))
                        .collect(Collectors.joining(", "));
                String orderBy = pkByTable.get(key).isEmpty()
                        ? ""
                        : " ORDER BY " + pkByTable.get(key).stream()
                                .map(DatabaseExportFormats::quoteIdent)
                                .collect(Collectors.joining(", "));
                String selectSql = "SELECT " + colNames + " FROM " + key.qualified() + orderBy;

                long tableRows = 0;
                StringBuilder tableSb = new StringBuilder();
                try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(selectSql)) {
                    while (rs.next()) {
                        tableSb.append("INSERT INTO ").append(key.qualified())
                                .append(" (").append(colNames).append(")");
                        if (hasAlwaysIdentity) {
                            tableSb.append(" OVERRIDING SYSTEM VALUE");
                        }
                        tableSb.append(" VALUES (");
                        for (int i = 0; i < writableCols.size(); i++) {
                            if (i > 0) tableSb.append(", ");
                            tableSb.append(toSqlLiteral(rs, i + 1, writableCols.get(i)));
                        }
                        tableSb.append(");\n");
                        tableRows++;
                    }
                }
                sb.append("-- Table: ").append(key.plain()).append(" (").append(tableRows).append(" rows)\n");
                if (tableRows > 0) {
                    sb.append(tableSb);
                }
                sb.append('\n');
                totalRows += tableRows;
            }
        }

        if (opts.includeForeignKeys() && !fkStatements.isEmpty()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 5. Foreign Key Constraints\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (String fk : fkStatements) {
                sb.append(fk).append('\n');
            }
            sb.append('\n');
        }

        if (opts.includeIndexes() && indexCount > 0) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 6. Indexes\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (TableKey key : insertOrder) {
                for (IndexDef idx : indexesByTable.get(key)) {
                    sb.append(idx.definition()).append(";\n");
                }
            }
            sb.append('\n');
        }

        if (opts.includeSequences()) {
            sb.append("-- -------------------------------------------------------------------------\n");
            sb.append("-- 7. Reset Serial / Identity Sequences\n");
            sb.append("-- -------------------------------------------------------------------------\n");
            for (TableKey key : insertOrder) {
                for (ColumnDef c : colsByTable.get(key)) {
                    String seqName = findSerialSequence(conn, key, c.name());
                    if (seqName != null && !seqName.isBlank()) {
                        sb.append("SELECT setval(")
                                .append(quoteSqlString(seqName))
                                .append(", COALESCE((SELECT MAX(").append(quoteIdent(c.name()))
                                .append(") FROM ").append(key.qualified()).append("), 1), ")
                                .append("(SELECT COUNT(*) > 0 FROM ").append(key.qualified()).append("));\n");
                    } else if (c.columnDefault() != null && c.columnDefault().startsWith("nextval(")) {
                        String extracted = extractSeqFromDefault(c.columnDefault());
                        if (extracted != null) {
                            sb.append("SELECT setval(")
                                    .append(quoteSqlString(extracted))
                                    .append(", COALESCE((SELECT MAX(").append(quoteIdent(c.name()))
                                    .append(") FROM ").append(key.qualified()).append("), 1), ")
                                    .append("(SELECT COUNT(*) > 0 FROM ").append(key.qualified()).append("));\n");
                        }
                    }
                }
            }
            sb.append('\n');
        }

        if (opts.includeTransaction()) {
            sb.append("COMMIT;\n");
        }
        sb.append("-- End of dump: ").append(insertOrder.size()).append(" tables, ")
                .append(totalRows).append(" rows, ")
                .append(indexCount).append(" indexes.\n");

        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        return new ExportPayload(
                bytes,
                "application/sql; charset=UTF-8",
                ".sql",
                new ExportStats(insertOrder.size(), totalRows, indexCount, constraintCount));
    }

    static ExportPayload buildCsvZip(
            Connection conn,
            ObjectMapper objectMapper,
            List<String> schemas,
            Set<String> excludedTables,
            String exportedBy,
            String sourceMode) throws SQLException, IOException {
        ByteArrayOutputStream baos = new ByteArrayOutputStream(32 * 1024);
        long totalRows = 0;
        int totalTables = 0;
        List<Map<String, Object>> manifestTables = new ArrayList<>();

        try (ZipOutputStream zos = new ZipOutputStream(baos, StandardCharsets.UTF_8)) {
            for (String schema : schemas) {
                for (String table : listTables(conn, schema, excludedTables)) {
                    TableKey key = new TableKey(schema, table);
                    List<ColumnDef> cols = listColumns(conn, schema, table).stream()
                            .filter(c -> !c.generated())
                            .toList();
                    if (cols.isEmpty()) continue;

                    String entryName = schema + "__" + table + ".csv";
                    zos.putNextEntry(new ZipEntry(entryName));
                    Writer w = new OutputStreamWriter(zos, StandardCharsets.UTF_8);

                    for (int i = 0; i < cols.size(); i++) {
                        if (i > 0) w.write(',');
                        w.write(escapeCsv(cols.get(i).name()));
                    }
                    w.write("\r\n");

                    String colExpr = cols.stream().map(c -> quoteIdent(c.name())).collect(Collectors.joining(", "));
                    List<String> pkCols = listPrimaryKeyColumns(conn, schema, table);
                    String orderBy = pkCols.isEmpty()
                            ? ""
                            : " ORDER BY " + pkCols.stream().map(DatabaseExportFormats::quoteIdent).collect(Collectors.joining(", "));
                    long rows = 0;
                    try (Statement st = conn.createStatement();
                         ResultSet rs = st.executeQuery("SELECT " + colExpr + " FROM " + key.qualified() + orderBy)) {
                        while (rs.next()) {
                            for (int i = 0; i < cols.size(); i++) {
                                if (i > 0) w.write(',');
                                String cell = toRawString(rs, i + 1, cols.get(i));
                                if (cell != null) {
                                    w.write(escapeCsv(cell));
                                }
                            }
                            w.write("\r\n");
                            rows++;
                        }
                    }
                    w.flush();
                    zos.closeEntry();

                    totalRows += rows;
                    totalTables++;
                    Map<String, Object> tm = new LinkedHashMap<>();
                    tm.put("schema", schema);
                    tm.put("table", table);
                    tm.put("file", entryName);
                    tm.put("rows", rows);
                    tm.put("columns", cols.stream().map(ColumnDef::name).toList());
                    manifestTables.add(tm);
                }
            }

            Map<String, Object> manifest = new LinkedHashMap<>();
            manifest.put("format", "aarogyam-db-csv-zip");
            manifest.put("version", 1);
            manifest.put("exportedAt", Instant.now().toString());
            manifest.put("exportedBy", exportedBy);
            manifest.put("sourceMode", sourceMode);
            manifest.put("schemas", schemas);
            manifest.put("totalTables", totalTables);
            manifest.put("totalRows", totalRows);
            manifest.put("tables", manifestTables);

            zos.putNextEntry(new ZipEntry("manifest.json"));
            zos.write(objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(manifest));
            zos.closeEntry();
        }

        return new ExportPayload(
                baos.toByteArray(),
                "application/zip",
                ".zip",
                new ExportStats(totalTables, totalRows, 0, 0));
    }

    static ExportPayload buildXml(
            Connection conn,
            List<String> schemas,
            Set<String> excludedTables,
            String exportedBy,
            String sourceMode) throws SQLException {
        StringBuilder sb = new StringBuilder(64 * 1024);
        sb.append("<?xml version=\"1.0\" encoding=\"UTF-8\"?>\n");
        sb.append("<aarogyam-database format=\"aarogyam-db-xml\" version=\"1\"")
                .append(" exportedAt=\"").append(escapeXmlAttr(Instant.now().toString())).append('"')
                .append(" exportedBy=\"").append(escapeXmlAttr(exportedBy)).append('"')
                .append(" sourceMode=\"").append(escapeXmlAttr(sourceMode)).append('"')
                .append(" schemas=\"").append(escapeXmlAttr(String.join(",", schemas))).append("\">\n");

        int totalTables = 0;
        long totalRows = 0;

        for (String schema : schemas) {
            sb.append("  <schema name=\"").append(escapeXmlAttr(schema)).append("\">\n");
            for (String table : listTables(conn, schema, excludedTables)) {
                TableKey key = new TableKey(schema, table);
                List<ColumnDef> cols = listColumns(conn, schema, table).stream()
                        .filter(c -> !c.generated())
                        .toList();
                if (cols.isEmpty()) continue;

                String colExpr = cols.stream().map(c -> quoteIdent(c.name())).collect(Collectors.joining(", "));
                List<String> pkCols = listPrimaryKeyColumns(conn, schema, table);
                String orderBy = pkCols.isEmpty()
                        ? ""
                        : " ORDER BY " + pkCols.stream().map(DatabaseExportFormats::quoteIdent).collect(Collectors.joining(", "));

                StringBuilder rowsSb = new StringBuilder();
                long rows = 0;
                try (Statement st = conn.createStatement();
                     ResultSet rs = st.executeQuery("SELECT " + colExpr + " FROM " + key.qualified() + orderBy)) {
                    while (rs.next()) {
                        rowsSb.append("      <row>\n");
                        for (int i = 0; i < cols.size(); i++) {
                            ColumnDef c = cols.get(i);
                            String val = toRawString(rs, i + 1, c);
                            if (val == null) {
                                rowsSb.append("        <col name=\"").append(escapeXmlAttr(c.name()))
                                        .append("\" null=\"true\"/>\n");
                            } else {
                                rowsSb.append("        <col name=\"").append(escapeXmlAttr(c.name()))
                                        .append("\" type=\"").append(escapeXmlAttr(c.dataType())).append("\">")
                                        .append(escapeXml(val)).append("</col>\n");
                            }
                        }
                        rowsSb.append("      </row>\n");
                        rows++;
                    }
                }
                sb.append("    <table name=\"").append(escapeXmlAttr(table))
                        .append("\" rowCount=\"").append(rows).append("\">\n");
                sb.append(rowsSb);
                sb.append("    </table>\n");
                totalTables++;
                totalRows += rows;
            }
            sb.append("  </schema>\n");
        }
        sb.append("</aarogyam-database>\n");

        return new ExportPayload(
                sb.toString().getBytes(StandardCharsets.UTF_8),
                "application/xml; charset=UTF-8",
                ".xml",
                new ExportStats(totalTables, totalRows, 0, 0));
    }

    /**
     * Splits a PostgreSQL SQL script into individual statements while properly respecting
     * single-quoted strings ('...'), E'...' backslash-escaped strings, double-quoted identifiers,
     * dollar-quoted strings ($$...$$ / $tag$...$tag$), -- line comments, and /* ... * / block comments.
     */
    static List<String> splitSqlStatements(String sql) {
        List<String> statements = new ArrayList<>();
        StringBuilder cur = new StringBuilder();
        int n = sql.length();
        int i = 0;

        while (i < n) {
            char ch = sql.charAt(i);
            char next = (i + 1 < n) ? sql.charAt(i + 1) : '\0';

            // Line comment --
            if (ch == '-' && next == '-') {
                while (i < n && sql.charAt(i) != '\n') i++;
                continue;
            }
            // Block comment /* ... */
            if (ch == '/' && next == '*') {
                i += 2;
                while (i + 1 < n && !(sql.charAt(i) == '*' && sql.charAt(i + 1) == '/')) i++;
                i = Math.min(n, i + 2);
                continue;
            }
            // Dollar-quoted string $$...$$ or $tag$...$tag$
            if (ch == '$') {
                String tag = matchDollarTag(sql, i);
                if (tag != null) {
                    int end = sql.indexOf(tag, i + tag.length());
                    if (end >= 0) {
                        cur.append(sql, i, end + tag.length());
                        i = end + tag.length();
                        continue;
                    }
                }
            }
            // E'...' escape string literal
            if ((ch == 'E' || ch == 'e') && next == '\'') {
                char prev = (i > 0) ? sql.charAt(i - 1) : ' ';
                if (!Character.isLetterOrDigit(prev) && prev != '_') {
                    cur.append(ch).append(next);
                    i += 2;
                    while (i < n) {
                        char c = sql.charAt(i);
                        cur.append(c);
                        if (c == '\\' && i + 1 < n) {
                            cur.append(sql.charAt(i + 1));
                            i += 2;
                            continue;
                        }
                        if (c == '\'') {
                            if (i + 1 < n && sql.charAt(i + 1) == '\'') {
                                cur.append('\'');
                                i += 2;
                                continue;
                            }
                            i++;
                            break;
                        }
                        i++;
                    }
                    continue;
                }
            }
            // Standard single-quoted string literal '...'
            if (ch == '\'') {
                cur.append(ch);
                i++;
                while (i < n) {
                    char c = sql.charAt(i);
                    cur.append(c);
                    if (c == '\'') {
                        if (i + 1 < n && sql.charAt(i + 1) == '\'') {
                            cur.append('\'');
                            i += 2;
                            continue;
                        }
                        i++;
                        break;
                    }
                    i++;
                }
                continue;
            }
            // Double-quoted identifier "..."
            if (ch == '"') {
                cur.append(ch);
                i++;
                while (i < n) {
                    char c = sql.charAt(i);
                    cur.append(c);
                    if (c == '"') {
                        if (i + 1 < n && sql.charAt(i + 1) == '"') {
                            cur.append('"');
                            i += 2;
                            continue;
                        }
                        i++;
                        break;
                    }
                    i++;
                }
                continue;
            }
            // Statement terminator
            if (ch == ';') {
                String stmt = cur.toString().trim();
                if (!stmt.isEmpty()) {
                    statements.add(stmt);
                }
                cur.setLength(0);
                i++;
                continue;
            }

            cur.append(ch);
            i++;
        }

        String tail = cur.toString().trim();
        if (!tail.isEmpty()) {
            statements.add(tail);
        }
        return statements;
    }

    private static String matchDollarTag(String sql, int start) {
        int n = sql.length();
        int j = start + 1;
        while (j < n) {
            char c = sql.charAt(j);
            if (c == '$') {
                return sql.substring(start, j + 1);
            }
            if (!Character.isLetterOrDigit(c) && c != '_') {
                return null;
            }
            j++;
        }
        return null;
    }

    private static String buildCreateTableSql(TableKey key, List<ColumnDef> cols, List<ConstraintDef> constraints) {
        StringBuilder sb = new StringBuilder();
        sb.append("CREATE TABLE ").append(key.qualified()).append(" (\n");
        List<String> lines = new ArrayList<>();
        for (ColumnDef c : cols) {
            StringBuilder colLine = new StringBuilder();
            colLine.append("  ").append(quoteIdent(c.name())).append(' ').append(formatColumnType(c));
            if (c.generated() && c.generationExpr() != null && !c.generationExpr().isBlank()) {
                colLine.append(" GENERATED ALWAYS AS (").append(c.generationExpr()).append(") STORED");
            } else if (c.identity()) {
                colLine.append(" GENERATED ")
                        .append("ALWAYS".equalsIgnoreCase(c.identityGeneration()) ? "ALWAYS" : "BY DEFAULT")
                        .append(" AS IDENTITY");
            } else if (c.columnDefault() != null && !c.columnDefault().isBlank()) {
                colLine.append(" DEFAULT ").append(c.columnDefault());
            }
            if (!c.nullable()) {
                colLine.append(" NOT NULL");
            }
            lines.add(colLine.toString());
        }
        // Inline PRIMARY KEY, UNIQUE, and CHECK constraints; FOREIGN KEYs are added after INSERTs
        for (ConstraintDef con : constraints) {
            if ("p".equals(con.type()) || "u".equals(con.type()) || "c".equals(con.type())) {
                lines.add("  CONSTRAINT " + quoteIdent(con.name()) + " " + con.definition());
            }
        }
        sb.append(String.join(",\n", lines));
        sb.append("\n);");
        return sb.toString();
    }

    private static String formatColumnType(ColumnDef c) {
        String dt = c.dataType().toLowerCase();
        String udt = c.udtName().toLowerCase();
        if ("character varying".equals(dt)) {
            return c.charMaxLen() != null ? "VARCHAR(" + c.charMaxLen() + ")" : "VARCHAR";
        }
        if ("character".equals(dt)) {
            return c.charMaxLen() != null ? "CHAR(" + c.charMaxLen() + ")" : "CHAR";
        }
        if ("numeric".equals(dt) || "decimal".equals(dt)) {
            if (c.numPrecision() != null) {
                return c.numScale() != null
                        ? "NUMERIC(" + c.numPrecision() + "," + c.numScale() + ")"
                        : "NUMERIC(" + c.numPrecision() + ")";
            }
            return "NUMERIC";
        }
        if ("bigint".equals(dt)) return "BIGINT";
        if ("integer".equals(dt)) return "INTEGER";
        if ("smallint".equals(dt)) return "SMALLINT";
        if ("boolean".equals(dt)) return "BOOLEAN";
        if ("double precision".equals(dt)) return "DOUBLE PRECISION";
        if ("real".equals(dt)) return "REAL";
        if ("bytea".equals(dt)) return "BYTEA";
        if ("text".equals(dt)) return "TEXT";
        if ("date".equals(dt)) return "DATE";
        if ("uuid".equals(dt)) return "UUID";
        if ("jsonb".equals(dt) || "jsonb".equals(udt)) return "JSONB";
        if ("json".equals(dt) || "json".equals(udt)) return "JSON";
        if (dt.startsWith("timestamp")) {
            return dt.contains("with time zone") ? "TIMESTAMPTZ" : "TIMESTAMP";
        }
        if (dt.startsWith("time")) {
            return dt.contains("with time zone") ? "TIMETZ" : "TIME";
        }
        if ("array".equals(dt) && udt.startsWith("_")) {
            return udt.substring(1) + "[]";
        }
        return c.dataType().toUpperCase();
    }

    private static String toSqlLiteral(ResultSet rs, int index, ColumnDef col) throws SQLException {
        Object val = rs.getObject(index);
        if (val == null) return "NULL";

        String dt = col.dataType().toLowerCase();
        String udt = col.udtName().toLowerCase();

        if ("bytea".equals(dt) || "bytea".equals(udt)) {
            byte[] bytes = rs.getBytes(index);
            if (bytes == null) return "NULL";
            String b64 = Base64.getEncoder().encodeToString(bytes);
            return "decode(" + quoteSqlString(b64) + ", 'base64')";
        }
        if ("boolean".equals(dt) || "bool".equals(udt)) {
            return rs.getBoolean(index) ? "TRUE" : "FALSE";
        }
        if (val instanceof Number) {
            return String.valueOf(val);
        }
        if (val instanceof Date d) {
            return quoteSqlString(d.toLocalDate().toString()) + "::date";
        }
        if (val instanceof Time t) {
            return quoteSqlString(t.toLocalTime().toString()) + "::time";
        }
        if (val instanceof Timestamp ts) {
            if ("timestamptz".equals(udt) || dt.contains("with time zone")) {
                return quoteSqlString(ts.toInstant().toString()) + "::timestamptz";
            }
            return quoteSqlString(ts.toLocalDateTime().toString()) + "::timestamp";
        }
        if ("jsonb".equals(dt) || "jsonb".equals(udt)) {
            return quoteSqlString(rs.getString(index)) + "::jsonb";
        }
        if ("json".equals(dt) || "json".equals(udt)) {
            return quoteSqlString(rs.getString(index)) + "::json";
        }
        if ("uuid".equals(dt) || "uuid".equals(udt)) {
            return quoteSqlString(String.valueOf(val)) + "::uuid";
        }
        return quoteSqlString(String.valueOf(val));
    }

    private static String toRawString(ResultSet rs, int index, ColumnDef col) throws SQLException {
        Object val = rs.getObject(index);
        if (val == null) return null;
        String dt = col.dataType().toLowerCase();
        String udt = col.udtName().toLowerCase();
        if ("bytea".equals(dt) || "bytea".equals(udt)) {
            byte[] bytes = rs.getBytes(index);
            return bytes != null ? Base64.getEncoder().encodeToString(bytes) : null;
        }
        if (val instanceof Timestamp ts) {
            if ("timestamptz".equals(udt) || dt.contains("with time zone")) {
                return ts.toInstant().toString();
            }
            return ts.toLocalDateTime().toString();
        }
        if ("json".equals(dt) || "jsonb".equals(dt) || "json".equals(udt) || "jsonb".equals(udt)) {
            return rs.getString(index);
        }
        return String.valueOf(val);
    }

    static String quoteSqlString(String s) {
        if (s == null) return "NULL";
        if (s.indexOf('\\') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0) {
            String escaped = s.replace("\\", "\\\\")
                    .replace("'", "''")
                    .replace("\r", "\\r")
                    .replace("\n", "\\n");
            return "E'" + escaped + "'";
        }
        return "'" + s.replace("'", "''") + "'";
    }

    static String quoteIdent(String ident) {
        return "\"" + ident.replace("\"", "\"\"") + "\"";
    }

    private static String escapeCsv(String s) {
        if (s == null) return "";
        boolean needsQuotes = s.indexOf(',') >= 0 || s.indexOf('"') >= 0 || s.indexOf('\n') >= 0 || s.indexOf('\r') >= 0;
        if (!needsQuotes) return s;
        return "\"" + s.replace("\"", "\"\"") + "\"";
    }

    private static String escapeXml(String s) {
        return s.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }

    private static String escapeXmlAttr(String s) {
        return escapeXml(s).replace("\"", "&quot;").replace("'", "&apos;");
    }

    private static List<String> listTables(Connection conn, String schema, Set<String> excludedTables) throws SQLException {
        List<String> tables = new ArrayList<>();
        String sql = """
                SELECT table_name
                FROM information_schema.tables
                WHERE table_schema = ? AND table_type = 'BASE TABLE'
                ORDER BY table_name
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    String name = rs.getString(1);
                    if (!excludedTables.contains(schema + "." + name)) {
                        tables.add(name);
                    }
                }
            }
        }
        return tables;
    }

    private static List<ColumnDef> listColumns(Connection conn, String schema, String table) throws SQLException {
        List<ColumnDef> cols = new ArrayList<>();
        String sql = """
                SELECT column_name, data_type, udt_name, udt_schema,
                       character_maximum_length, numeric_precision, numeric_scale,
                       is_nullable, column_default, is_identity, identity_generation,
                       COALESCE(is_generated, 'NEVER'), generation_expression
                FROM information_schema.columns
                WHERE table_schema = ? AND table_name = ?
                ORDER BY ordinal_position
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    Integer charLen = rs.getObject(5) != null ? rs.getInt(5) : null;
                    Integer numPrec = rs.getObject(6) != null ? rs.getInt(6) : null;
                    Integer numScale = rs.getObject(7) != null ? rs.getInt(7) : null;
                    cols.add(new ColumnDef(
                            rs.getString(1),
                            rs.getString(2),
                            rs.getString(3),
                            rs.getString(4),
                            charLen,
                            numPrec,
                            numScale,
                            "YES".equalsIgnoreCase(rs.getString(8)),
                            rs.getString(9),
                            "YES".equalsIgnoreCase(rs.getString(10)),
                            rs.getString(11),
                            "ALWAYS".equalsIgnoreCase(rs.getString(12)),
                            rs.getString(13)));
                }
            }
        }
        return cols;
    }

    private static List<String> listPrimaryKeyColumns(Connection conn, String schema, String table) throws SQLException {
        List<String> pk = new ArrayList<>();
        String sql = """
                SELECT kcu.column_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.key_column_usage kcu
                  ON tc.constraint_name = kcu.constraint_name
                 AND tc.table_schema = kcu.table_schema
                 AND tc.table_name = kcu.table_name
                WHERE tc.constraint_type = 'PRIMARY KEY'
                  AND tc.table_schema = ? AND tc.table_name = ?
                ORDER BY kcu.ordinal_position
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) pk.add(rs.getString(1));
            }
        }
        return pk;
    }

    private static List<ConstraintDef> listConstraints(Connection conn, String schema, String table) throws SQLException {
        List<ConstraintDef> list = new ArrayList<>();
        String sql = """
                SELECT con.conname, con.contype::text, pg_get_constraintdef(con.oid)
                FROM pg_constraint con
                JOIN pg_class rel ON rel.oid = con.conrelid
                JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
                WHERE nsp.nspname = ? AND rel.relname = ?
                ORDER BY CASE con.contype WHEN 'p' THEN 1 WHEN 'u' THEN 2 WHEN 'c' THEN 3 ELSE 4 END, con.conname
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    list.add(new ConstraintDef(rs.getString(1), rs.getString(2), rs.getString(3)));
                }
            }
        }
        return list;
    }

    private static List<IndexDef> listNonConstraintIndexes(Connection conn, String schema, String table) throws SQLException {
        List<IndexDef> list = new ArrayList<>();
        String sql = """
                SELECT i.indexname, i.indexdef
                FROM pg_indexes i
                WHERE i.schemaname = ? AND i.tablename = ?
                  AND NOT EXISTS (
                    SELECT 1
                    FROM pg_constraint con
                    JOIN pg_class rel ON rel.oid = con.conrelid
                    JOIN pg_namespace nsp ON nsp.oid = rel.relnamespace
                    WHERE nsp.nspname = i.schemaname
                      AND rel.relname = i.tablename
                      AND con.conname = i.indexname
                  )
                ORDER BY i.indexname
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    String def = rs.getString(2);
                    // Make idempotent if re-run
                    if (def.startsWith("CREATE UNIQUE INDEX ")) {
                        def = "CREATE UNIQUE INDEX IF NOT EXISTS " + def.substring("CREATE UNIQUE INDEX ".length());
                    } else if (def.startsWith("CREATE INDEX ")) {
                        def = "CREATE INDEX IF NOT EXISTS " + def.substring("CREATE INDEX ".length());
                    }
                    list.add(new IndexDef(rs.getString(1), def));
                }
            }
        }
        return list;
    }

    private static List<String> listStandaloneSequences(Connection conn, String schema, Set<String> excludedTables) throws SQLException {
        List<String> list = new ArrayList<>();
        String sql = """
                SELECT seq.relname, tbl.relname AS owner_table
                FROM pg_class seq
                JOIN pg_namespace nsp ON nsp.oid = seq.relnamespace
                LEFT JOIN pg_depend d ON d.objid = seq.oid AND d.deptype = 'a'
                LEFT JOIN pg_class tbl ON tbl.oid = d.refobjid
                WHERE seq.relkind = 'S' AND nsp.nspname = ?
                ORDER BY seq.relname
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    String seqName = rs.getString(1);
                    String ownerTable = rs.getString(2);
                    if (ownerTable != null && excludedTables.contains(schema + "." + ownerTable)) {
                        continue;
                    }
                    list.add("CREATE SEQUENCE IF NOT EXISTS " + quoteIdent(schema) + "." + quoteIdent(seqName) + ";");
                }
            }
        }
        return list;
    }

    private static String extractSeqFromDefault(String def) {
        int start = def.indexOf('\'');
        if (start < 0) return null;
        int end = def.indexOf('\'', start + 1);
        return end > start ? def.substring(start + 1, end) : null;
    }

    private static String findSerialSequence(Connection conn, TableKey key, String colName) throws SQLException {
        try (PreparedStatement ps = conn.prepareStatement("SELECT pg_get_serial_sequence(?, ?)")) {
            ps.setString(1, key.qualified());
            ps.setString(2, colName);
            try (ResultSet rs = ps.executeQuery()) {
                return rs.next() ? rs.getString(1) : null;
            }
        }
    }

    private static List<TableKey> sortByForeignKeys(Connection conn, List<TableKey> keys) throws SQLException {
        Map<String, TableKey> byPlain = new LinkedHashMap<>();
        for (TableKey k : keys) byPlain.put(k.plain(), k);
        Map<String, Set<String>> deps = new LinkedHashMap<>();
        for (TableKey k : keys) deps.put(k.plain(), new LinkedHashSet<>());

        String sql = """
                SELECT tc.table_schema, tc.table_name, ccu.table_schema, ccu.table_name
                FROM information_schema.table_constraints tc
                JOIN information_schema.constraint_column_usage ccu
                  ON tc.constraint_name = ccu.constraint_name
                 AND tc.constraint_schema = ccu.constraint_schema
                WHERE tc.constraint_type = 'FOREIGN KEY'
                """;
        try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                String child = rs.getString(1) + "." + rs.getString(2);
                String parent = rs.getString(3) + "." + rs.getString(4);
                if (!child.equals(parent) && deps.containsKey(child) && deps.containsKey(parent)) {
                    deps.get(child).add(parent);
                }
            }
        }

        List<TableKey> result = new ArrayList<>();
        Set<String> visited = new HashSet<>();
        Set<String> visiting = new HashSet<>();
        for (TableKey k : keys) {
            topoVisit(k.plain(), deps, byPlain, visited, visiting, result);
        }
        return result;
    }

    private static void topoVisit(
            String node,
            Map<String, Set<String>> deps,
            Map<String, TableKey> byPlain,
            Set<String> visited,
            Set<String> visiting,
            List<TableKey> result) {
        if (visited.contains(node) || visiting.contains(node)) return;
        visiting.add(node);
        for (String parent : deps.getOrDefault(node, Set.of())) {
            topoVisit(parent, deps, byPlain, visited, visiting, result);
        }
        visiting.remove(node);
        visited.add(node);
        result.add(byPlain.get(node));
    }
}
