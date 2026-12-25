package com.aarogyam.web;

import com.aarogyam.AarogyamApplication;
import com.aarogyam.model.DbBackupHistory;
import com.aarogyam.repo.DbBackupHistoryRepository;
import com.aarogyam.repo.RolePermissionRepository;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.sql.Connection;
import java.sql.Date;
import java.sql.PreparedStatement;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.sql.Statement;
import java.sql.Time;
import java.sql.Timestamp;
import java.sql.Types;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.OffsetDateTime;
import java.time.ZoneOffset;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import javax.sql.DataSource;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.TransactionDefinition;
import org.springframework.transaction.support.TransactionTemplate;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

@RestController
@RequestMapping("/api/admin/database")
public class AdminDatabaseController {
    private static final String JSON_BACKUP_FORMAT = "aarogyam-db-backup";
    private static final int BACKUP_VERSION = 1;
    private static final List<String> CORE_SCHEMAS = List.of("cms", "catalog", "orders", "admin");
    private static final List<String> ALLOWED_SCHEMAS = List.of("cms", "catalog", "orders", "admin", "public");
    private static final Set<String> ALLOWED_SCHEMA_SET = new HashSet<>(ALLOWED_SCHEMAS);
    private static final Set<String> EXCLUDED_TABLES = Set.of("admin.db_backup_history");
    private static final DateTimeFormatter FILE_TS = DateTimeFormatter.ofPattern("yyyy-MM-dd_HH-mm-ss");

    private final DataSource dataSource;
    private final ObjectMapper objectMapper;
    private final RolePermissionRepository rolePermissions;
    private final DbBackupHistoryRepository historyRepo;
    private final TransactionTemplate txTemplate;
    private final AuditLogService audit;
    private final AppProperties props;

    public AdminDatabaseController(
            DataSource dataSource,
            ObjectMapper objectMapper,
            RolePermissionRepository rolePermissions,
            DbBackupHistoryRepository historyRepo,
            PlatformTransactionManager txManager,
            AuditLogService audit,
            AppProperties props) {
        this.dataSource = dataSource;
        this.objectMapper = objectMapper;
        this.rolePermissions = rolePermissions;
        this.historyRepo = historyRepo;
        this.txTemplate = new TransactionTemplate(txManager);
        this.txTemplate.setPropagationBehavior(TransactionDefinition.PROPAGATION_REQUIRES_NEW);
        this.audit = audit;
        this.props = props;
    }

    private record ColumnMeta(String name, String dataType, String udtName, boolean generated) {}
    private record TableKey(String schema, String table) {
        String qualified() { return quoteIdent(schema) + "." + quoteIdent(table); }
        String plain() { return schema + "." + table; }
    }

    private List<String> userActions(HttpServletRequest req) {
        var session = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        if (session == null) return List.of();
        String role = session.role().toUpperCase();
        if ("SUPER_ADMIN".equals(role)) {
            return List.of("EXPORT_DATABASE", "IMPORT_DATABASE", "RESTART_BACKEND");
        }
        return rolePermissions.findById(role).map(p -> p.actionList()).orElse(List.of());
    }

    private boolean hasAction(HttpServletRequest req, String action) {
        return userActions(req).contains(action);
    }

    @GetMapping("/summary")
    public ResponseEntity<Map<String, Object>> summary(HttpServletRequest req) throws SQLException {
        List<String> actions = userActions(req);
        boolean canExport = actions.contains("EXPORT_DATABASE");
        boolean canImport = actions.contains("IMPORT_DATABASE");
        boolean canRestart = actions.contains("RESTART_BACKEND");

        List<Map<String, Object>> schemaSummaries = new ArrayList<>();
        long totalRows = 0;
        int totalTables = 0;

        Connection conn = DataSourceUtils.getConnection(dataSource);
        try {
            for (String schema : ALLOWED_SCHEMAS) {
                List<String> tables = listTables(conn, schema);
                if ("public".equals(schema) && tables.isEmpty()) continue;
                List<Map<String, Object>> tableInfos = new ArrayList<>();
                long schemaRows = 0;
                for (String table : tables) {
                    long count = countRows(conn, schema, table);
                    schemaRows += count;
                    totalRows += count;
                    totalTables++;
                    tableInfos.add(Map.of("table", table, "rows", count));
                }
                Map<String, Object> sMap = new LinkedHashMap<>();
                sMap.put("schema", schema);
                sMap.put("tableCount", tables.size());
                sMap.put("rowCount", schemaRows);
                sMap.put("tables", tableInfos);
                schemaSummaries.add(sMap);
            }
        } finally {
            DataSourceUtils.releaseConnection(conn, dataSource);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("mode", props.isLocal() ? "LOCAL" : "DNS");
        res.put("isLocal", props.isLocal());
        res.put("canExport", canExport);
        res.put("canImport", canImport);
        res.put("canRestart", canRestart);
        res.put("defaultExportFormat", "SQL");
        res.put("defaultImportFormat", "SQL");
        res.put("startedAt", AarogyamApplication.startedAt().toString());
        res.put("uptimeSeconds", Math.max(0, Instant.now().getEpochSecond() - AarogyamApplication.startedAt().getEpochSecond()));
        res.put("restarting", AarogyamApplication.isRestarting());
        res.put("restartCount", AarogyamApplication.restartCount());
        res.put("totalTables", totalTables);
        res.put("totalRows", totalRows);
        res.put("schemas", schemaSummaries);
        res.put("generatedAt", Instant.now().toString());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/restart")
    public ResponseEntity<Map<String, Object>> restartBackend(HttpServletRequest req) {
        if (!hasAction(req, "RESTART_BACKEND")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Your role does not have RESTART_BACKEND permission."));
        }
        String previousStartedAt = AarogyamApplication.startedAt().toString();
        boolean scheduled = AarogyamApplication.requestRestart();
        if (!scheduled) {
            return ResponseEntity.status(HttpStatus.CONFLICT)
                    .body(Map.of(
                            "restarting", true,
                            "message", "A backend restart is already in progress."));
        }
        audit.log(req, "RESTART_BACKEND", "DATABASE", null,
                "Triggered graceful backend service restart (previous startedAt: " + previousStartedAt + ")");
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("restarting", true);
        body.put("previousStartedAt", previousStartedAt);
        body.put("requestedAt", Instant.now().toString());
        body.put("message", "Backend service restart scheduled. It should come back online in a few seconds.");
        return ResponseEntity.status(HttpStatus.ACCEPTED).body(body);
    }

    @GetMapping("/history")
    public PagedResult<DbBackupHistory> history(
            @RequestParam(defaultValue = "ALL") String type,
            @RequestParam(required = false) Integer limit,
            @RequestParam(required = false) Long offset) {
        var pageReq = OffsetLimitPageable.of(
                limit,
                offset,
                props,
                Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.DESC, "id")));
        String cleanType = type != null ? type.trim().toUpperCase() : "ALL";
        Page<DbBackupHistory> page = ("IMPORT".equals(cleanType) || "EXPORT".equals(cleanType))
                ? historyRepo.findByOperationTypeIgnoreCase(cleanType, pageReq)
                : historyRepo.findAll(pageReq);
        return PagedResult.from(page, pageReq.getPageSize(), pageReq.getOffset());
    }

    @GetMapping("/export")
    public ResponseEntity<?> exportDatabase(
            @RequestParam(required = false) String schemas,
            @RequestParam(defaultValue = "SQL") String format,
            @RequestParam(defaultValue = "true") boolean includeDrop,
            @RequestParam(defaultValue = "true") boolean includeCreate,
            @RequestParam(defaultValue = "false") boolean includeDelete,
            @RequestParam(defaultValue = "true") boolean includeInsert,
            @RequestParam(defaultValue = "true") boolean includeIndexes,
            @RequestParam(defaultValue = "true") boolean includeForeignKeys,
            @RequestParam(defaultValue = "true") boolean includeSequences,
            @RequestParam(defaultValue = "true") boolean includeTransaction,
            HttpServletRequest req) throws SQLException, IOException {
        if (!hasAction(req, "EXPORT_DATABASE")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Your role does not have EXPORT_DATABASE permission."));
        }

        List<String> selectedSchemas = resolveSchemas(schemas);
        if (selectedSchemas.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("message", "Select at least one valid schema (cms, catalog, orders, admin, public)."));
        }

        String fmt = format.trim().toUpperCase();
        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String exportedBy = actor != null ? actor.username() : "SYSTEM";
        String sourceMode = props.isLocal() ? "LOCAL" : "DNS";
        long started = System.currentTimeMillis();

        byte[] payloadBytes;
        String contentType;
        String ext;
        int totalTables;
        long totalRows;
        String suffix = "";

        Connection conn = DataSourceUtils.getConnection(dataSource);
        try {
            switch (fmt) {
                case "SQL" -> {
                    var opts = new DatabaseExportFormats.SqlExportOptions(
                            includeDrop, includeCreate, includeDelete, includeInsert,
                            includeIndexes, includeForeignKeys, includeSequences, includeTransaction);
                    var p = DatabaseExportFormats.buildSql(conn, selectedSchemas, EXCLUDED_TABLES, exportedBy, sourceMode, opts);
                    payloadBytes = p.bytes();
                    contentType = p.contentType();
                    ext = p.extension();
                    totalTables = p.stats().tableCount();
                    totalRows = p.stats().rowCount();
                }
                case "SQL_DATA_ONLY" -> {
                    var p = DatabaseExportFormats.buildSql(
                            conn, selectedSchemas, EXCLUDED_TABLES, exportedBy, sourceMode,
                            DatabaseExportFormats.SqlExportOptions.dataOnly());
                    payloadBytes = p.bytes();
                    contentType = p.contentType();
                    ext = p.extension();
                    suffix = "-data-only";
                    totalTables = p.stats().tableCount();
                    totalRows = p.stats().rowCount();
                }
                case "CSV_ZIP" -> {
                    var p = DatabaseExportFormats.buildCsvZip(conn, objectMapper, selectedSchemas, EXCLUDED_TABLES, exportedBy, sourceMode);
                    payloadBytes = p.bytes();
                    contentType = p.contentType();
                    ext = p.extension();
                    suffix = "-csv";
                    totalTables = p.stats().tableCount();
                    totalRows = p.stats().rowCount();
                }
                case "XML" -> {
                    var p = DatabaseExportFormats.buildXml(conn, selectedSchemas, EXCLUDED_TABLES, exportedBy, sourceMode);
                    payloadBytes = p.bytes();
                    contentType = p.contentType();
                    ext = p.extension();
                    totalTables = p.stats().tableCount();
                    totalRows = p.stats().rowCount();
                }
                case "JSON" -> {
                    var jsonOut = buildJsonBackup(conn, selectedSchemas, actor, sourceMode);
                    payloadBytes = objectMapper.writerWithDefaultPrettyPrinter().writeValueAsBytes(jsonOut.backup());
                    contentType = MediaType.APPLICATION_JSON_VALUE;
                    ext = ".json";
                    totalTables = jsonOut.tableCount();
                    totalRows = jsonOut.rowCount();
                }
                default -> {
                    return ResponseEntity.badRequest().body(Map.of(
                            "message", "Unsupported export format '" + fmt + "'. Use SQL, SQL_DATA_ONLY, JSON, CSV_ZIP, or XML."));
                }
            }
        } finally {
            DataSourceUtils.releaseConnection(conn, dataSource);
        }

        long exportMs = System.currentTimeMillis() - started;
        String filename = "aarogyam-db-backup-" + LocalDateTime.now().format(FILE_TS) + suffix + ext;

        saveHistory(actor, "EXPORT", filename, payloadBytes.length, fmt,
                String.join(",", selectedSchemas), sourceMode,
                totalTables, totalRows, exportMs, "SUCCESS", null);

        audit.log(req, "EXPORT_DATABASE", "DATABASE", null,
                "Exported [" + fmt + "] " + totalTables + " tables (" + totalRows + " rows) across schemas: "
                        + String.join(", ", selectedSchemas) + " (" + filename + ")");

        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                .header(HttpHeaders.CONTENT_TYPE, contentType)
                .contentLength(payloadBytes.length)
                .body(payloadBytes);
    }

    private record JsonBackupOut(Map<String, Object> backup, int tableCount, long rowCount) {}

    private JsonBackupOut buildJsonBackup(
            Connection conn, List<String> selectedSchemas, AdminSessionService.AdminSession actor, String sourceMode) throws SQLException {
        Map<String, Object> backup = new LinkedHashMap<>();
        backup.put("format", JSON_BACKUP_FORMAT);
        backup.put("version", BACKUP_VERSION);
        backup.put("exportedAt", Instant.now().toString());
        backup.put("exportedBy", actor != null ? actor.username() : "SYSTEM");
        backup.put("exportedByRole", actor != null ? actor.role() : "SYSTEM");
        backup.put("sourceMode", sourceMode);
        backup.put("schemas", selectedSchemas);

        Map<String, Map<String, Object>> schemaData = new LinkedHashMap<>();
        long totalRows = 0;
        int totalTables = 0;

        for (String schema : selectedSchemas) {
            List<String> tables = listTables(conn, schema);
            Map<String, Object> tableDump = new LinkedHashMap<>();
            for (String table : tables) {
                List<ColumnMeta> cols = listColumns(conn, schema, table);
                List<String> pkCols = listPrimaryKeyColumns(conn, schema, table);
                Map<String, String> colTypes = new LinkedHashMap<>();
                for (ColumnMeta c : cols) {
                    colTypes.put(c.name(), c.dataType() + ":" + c.udtName());
                }
                List<Map<String, Object>> rows = dumpRows(conn, schema, table, cols, pkCols);
                totalRows += rows.size();
                totalTables++;

                Map<String, Object> tObj = new LinkedHashMap<>();
                tObj.put("primaryKey", pkCols);
                tObj.put("columnTypes", colTypes);
                tObj.put("rowCount", rows.size());
                tObj.put("rows", rows);
                tableDump.put(table, tObj);
            }
            schemaData.put(schema, tableDump);
        }

        backup.put("totalTables", totalTables);
        backup.put("totalRows", totalRows);
        backup.put("data", schemaData);
        return new JsonBackupOut(backup, totalTables, totalRows);
    }

    @PostMapping(value = "/preview", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> previewImport(
            @RequestParam("file") MultipartFile file,
            HttpServletRequest req) throws SQLException, IOException {
        if (!hasAction(req, "IMPORT_DATABASE")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Your role does not have IMPORT_DATABASE permission."));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please choose a backup file (.sql, .json, .zip, or .xml)."));
        }

        byte[] bytes = file.getBytes();
        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "backup";
        String detectedFormat = DatabaseImportParsers.detectFileFormat(fileName, bytes);

        if ("SQL".equals(detectedFormat)) {
            return ResponseEntity.ok(previewSql(fileName, bytes));
        }

        Map<String, Object> backup;
        try {
            backup = parseStructuredBackup(detectedFormat, bytes);
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }

        Map<String, Object> data = (Map<String, Object>) backup.get("data");
        List<Map<String, Object>> schemaPreviews = new ArrayList<>();
        List<String> warnings = new ArrayList<>();
        long totalRows = 0;
        int matchedTables = 0;

        Connection conn = DataSourceUtils.getConnection(dataSource);
        try {
            for (String schema : ALLOWED_SCHEMAS) {
                Object rawSchema = data.get(schema);
                if (!(rawSchema instanceof Map<?, ?> tablesMap)) continue;
                Set<String> targetTables = new HashSet<>(listTables(conn, schema));
                List<Map<String, Object>> tablePreviews = new ArrayList<>();
                long schemaRows = 0;

                for (Map.Entry<?, ?> entry : tablesMap.entrySet()) {
                    String table = String.valueOf(entry.getKey());
                    if (EXCLUDED_TABLES.contains(schema + "." + table)) continue;
                    if (!(entry.getValue() instanceof Map<?, ?> tObj)) continue;
                    List<?> rows = tObj.get("rows") instanceof List<?> r ? r : List.of();
                    boolean exists = targetTables.contains(table);
                    if (!exists) {
                        warnings.add("Table " + schema + "." + table + " does not exist in target DB (will be skipped).");
                    } else {
                        matchedTables++;
                        schemaRows += rows.size();
                        totalRows += rows.size();
                    }
                    Map<String, Object> tp = new LinkedHashMap<>();
                    tp.put("table", table);
                    tp.put("existsInTarget", exists);
                    tp.put("rowCount", rows.size());
                    tablePreviews.add(tp);
                }

                Map<String, Object> sp = new LinkedHashMap<>();
                sp.put("schema", schema);
                sp.put("rowCount", schemaRows);
                sp.put("tableCount", tablePreviews.size());
                sp.put("tables", tablePreviews);
                schemaPreviews.add(sp);
            }
        } finally {
            DataSourceUtils.releaseConnection(conn, dataSource);
        }

        if (containsTable(data, "admin", "admin_user") && !hasActiveSuperAdminInBackup(data)) {
            warnings.add("admin.admin_user in this backup has no active SUPER_ADMIN account. REPLACE mode will be blocked to prevent lockout.");
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("valid", true);
        res.put("fileFormat", detectedFormat);
        res.put("format", backup.get("format"));
        res.put("version", backup.get("version"));
        res.put("exportedAt", backup.getOrDefault("exportedAt", ""));
        res.put("exportedBy", backup.getOrDefault("exportedBy", ""));
        res.put("sourceMode", backup.getOrDefault("sourceMode", ""));
        res.put("fileName", fileName);
        res.put("fileSizeBytes", bytes.length);
        res.put("matchedTables", matchedTables);
        res.put("totalRows", totalRows);
        res.put("schemas", schemaPreviews);
        res.put("warnings", warnings);
        return ResponseEntity.ok(res);
    }

    private Map<String, Object> previewSql(String fileName, byte[] bytes) {
        String sql = new String(bytes, StandardCharsets.UTF_8);
        List<String> statements = DatabaseExportFormats.splitSqlStatements(sql);
        Map<String, Long> counts = new LinkedHashMap<>();
        Set<String> tables = new LinkedHashSet<>();
        Set<String> schemas = new LinkedHashSet<>();
        List<String> warnings = new ArrayList<>();
        int skippedHistory = 0;

        for (String stmt : statements) {
            if (DatabaseImportParsers.isTransactionControl(stmt)) continue;
            String blocked = DatabaseImportParsers.checkBlockedSql(stmt);
            if (blocked != null) {
                warnings.add(blocked);
                continue;
            }
            if (DatabaseImportParsers.touchesExcludedTable(stmt, EXCLUDED_TABLES)) {
                skippedHistory++;
                continue;
            }
            String kind = DatabaseImportParsers.classifySql(stmt);
            counts.merge(kind, 1L, Long::sum);
            for (String tbl : DatabaseImportParsers.extractSqlTables(stmt)) {
                tables.add(tbl);
                int dot = tbl.indexOf('.');
                if (dot > 0) schemas.add(tbl.substring(0, dot));
            }
        }
        if (skippedHistory > 0) {
            warnings.add(skippedHistory + " statement(s) targeting admin.db_backup_history will be skipped to preserve upload history.");
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("valid", true);
        res.put("fileFormat", "SQL");
        res.put("fileName", fileName);
        res.put("fileSizeBytes", bytes.length);
        res.put("totalStatements", statements.size());
        res.put("statementCounts", counts);
        res.put("matchedTables", tables.size());
        res.put("totalRows", counts.getOrDefault("INSERT", 0L));
        res.put("referencedSchemas", new ArrayList<>(schemas));
        res.put("referencedTables", new ArrayList<>(tables));
        res.put("warnings", warnings);
        return res;
    }

    @PostMapping(value = "/import", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @SuppressWarnings("unchecked")
    public ResponseEntity<?> importDatabase(
            @RequestParam("file") MultipartFile file,
            @RequestParam(defaultValue = "REPLACE") String mode,
            @RequestParam(required = false) String schemas,
            HttpServletRequest req) {
        if (!hasAction(req, "IMPORT_DATABASE")) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("message", "Your role does not have IMPORT_DATABASE permission."));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("message", "Please choose a backup file (.sql, .json, .zip, or .xml)."));
        }

        var actor = (AdminSessionService.AdminSession) req.getAttribute("adminSession");
        String origFileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "backup";
        byte[] bytes;
        try {
            bytes = file.getBytes();
        } catch (IOException ex) {
            return ResponseEntity.badRequest().body(Map.of("message", "Could not read uploaded file."));
        }
        long fileSize = bytes.length;
        String detectedFormat = DatabaseImportParsers.detectFileFormat(origFileName, bytes);

        if ("SQL".equals(detectedFormat)) {
            return runSqlImport(bytes, origFileName, fileSize, actor, req);
        }

        String importMode = mode.trim().toUpperCase();
        if (!"REPLACE".equals(importMode) && !"MERGE".equals(importMode)) {
            return ResponseEntity.badRequest().body(Map.of("message", "Invalid import mode. Use REPLACE or MERGE."));
        }

        Map<String, Object> backup;
        try {
            backup = parseStructuredBackup(detectedFormat, bytes);
        } catch (IllegalArgumentException | IOException ex) {
            saveHistory(actor, "IMPORT", origFileName, fileSize, detectedFormat + "_" + importMode, schemas,
                    null, 0, 0, 0, "FAILED", ex.getMessage());
            return ResponseEntity.badRequest().body(Map.of("message", ex.getMessage()));
        }

        String sourceMode = backup.get("sourceMode") != null ? String.valueOf(backup.get("sourceMode")) : null;
        List<String> selectedSchemas = resolveSchemas(schemas);
        Map<String, Object> data = (Map<String, Object>) backup.get("data");

        if ("REPLACE".equals(importMode)
                && selectedSchemas.contains("admin")
                && containsTable(data, "admin", "admin_user")
                && !hasActiveSuperAdminInBackup(data)) {
            String msg = "Import aborted: backup admin.admin_user has no active SUPER_ADMIN account. This check prevents locking out platform administration.";
            saveHistory(actor, "IMPORT", origFileName, fileSize, detectedFormat + "_" + importMode,
                    String.join(",", selectedSchemas), sourceMode, 0, 0, 0, "FAILED", msg);
            return ResponseEntity.badRequest().body(Map.of("message", msg));
        }

        long started = System.currentTimeMillis();
        try {
            Map<String, Object> txResult = txTemplate.execute(status -> {
                try {
                    return executeStructuredImport(data, selectedSchemas, importMode);
                } catch (Exception ex) {
                    status.setRollbackOnly();
                    throw new RuntimeException(ex.getMessage(), ex);
                }
            });

            if (txResult == null) {
                throw new IllegalStateException("Import transaction returned no result.");
            }
            if (Boolean.FALSE.equals(txResult.get("imported"))) {
                String msg = String.valueOf(txResult.get("message"));
                saveHistory(actor, "IMPORT", origFileName, fileSize, detectedFormat + "_" + importMode,
                        String.join(",", selectedSchemas), sourceMode, 0, 0,
                        System.currentTimeMillis() - started, "FAILED", msg);
                return ResponseEntity.badRequest().body(Map.of("message", msg));
            }

            long durationMs = System.currentTimeMillis() - started;
            int tablesImported = ((Number) txResult.get("tablesImported")).intValue();
            long totalInserted = ((Number) txResult.get("totalRows")).longValue();

            saveHistory(actor, "IMPORT", origFileName, fileSize, detectedFormat + "_" + importMode,
                    String.join(",", selectedSchemas), sourceMode,
                    tablesImported, totalInserted, durationMs, "SUCCESS", null);

            audit.log(req, "IMPORT_DATABASE", "DATABASE", null,
                    "Imported [" + detectedFormat + "/" + importMode + "] " + tablesImported + " tables (" + totalInserted
                            + " rows) from " + origFileName + " in " + durationMs + "ms");

            txResult.put("fileFormat", detectedFormat);
            txResult.put("mode", importMode);
            txResult.put("fileName", origFileName);
            txResult.put("schemas", selectedSchemas);
            txResult.put("durationMs", durationMs);
            return ResponseEntity.ok(txResult);
        } catch (Exception ex) {
            long durationMs = System.currentTimeMillis() - started;
            String errMsg = ex.getMessage() != null ? ex.getMessage() : "Database import failed.";
            saveHistory(actor, "IMPORT", origFileName, fileSize, detectedFormat + "_" + importMode,
                    String.join(",", selectedSchemas), sourceMode, 0, 0, durationMs, "FAILED", errMsg);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "Database import failed and was rolled back: " + errMsg));
        }
    }

    private ResponseEntity<?> runSqlImport(
            byte[] bytes, String fileName, long fileSize, AdminSessionService.AdminSession actor, HttpServletRequest req) {
        String sql = new String(bytes, StandardCharsets.UTF_8);
        List<String> statements = DatabaseExportFormats.splitSqlStatements(sql);
        if (statements.isEmpty()) {
            String msg = "SQL file contains no executable statements.";
            saveHistory(actor, "IMPORT", fileName, fileSize, "SQL", null, null, 0, 0, 0, "FAILED", msg);
            return ResponseEntity.badRequest().body(Map.of("message", msg));
        }

        for (String stmt : statements) {
            String blocked = DatabaseImportParsers.checkBlockedSql(stmt);
            if (blocked != null) {
                saveHistory(actor, "IMPORT", fileName, fileSize, "SQL", null, null, 0, 0, 0, "FAILED", blocked);
                return ResponseEntity.badRequest().body(Map.of("message", blocked));
            }
        }

        long started = System.currentTimeMillis();
        try {
            Map<String, Object> txResult = txTemplate.execute(status -> {
                Map<String, Long> executedCounts = new LinkedHashMap<>();
                Set<String> tables = new LinkedHashSet<>();
                Set<String> schemas = new LinkedHashSet<>();
                List<String> warnings = new ArrayList<>();
                int executedTotal = 0;
                int skippedHistory = 0;

                Connection conn = DataSourceUtils.getConnection(dataSource);
                try (Statement st = conn.createStatement()) {
                    for (int i = 0; i < statements.size(); i++) {
                        String stmt = statements.get(i);
                        if (DatabaseImportParsers.isTransactionControl(stmt)) continue;
                        if (DatabaseImportParsers.touchesExcludedTable(stmt, EXCLUDED_TABLES)) {
                            skippedHistory++;
                            continue;
                        }
                        try {
                            st.execute(stmt);
                        } catch (SQLException ex) {
                            String preview = stmt.length() > 140 ? stmt.substring(0, 140) + "..." : stmt;
                            throw new RuntimeException("Statement #" + (i + 1) + " failed: " + ex.getMessage() + " | SQL: " + preview, ex);
                        }
                        executedTotal++;
                        String kind = DatabaseImportParsers.classifySql(stmt);
                        executedCounts.merge(kind, 1L, Long::sum);
                        for (String tbl : DatabaseImportParsers.extractSqlTables(stmt)) {
                            tables.add(tbl);
                            int dot = tbl.indexOf('.');
                            if (dot > 0) schemas.add(tbl.substring(0, dot));
                        }
                    }
                } catch (SQLException ex) {
                    status.setRollbackOnly();
                    throw new RuntimeException(ex.getMessage(), ex);
                } finally {
                    DataSourceUtils.releaseConnection(conn, dataSource);
                }

                if (skippedHistory > 0) {
                    warnings.add("Skipped " + skippedHistory + " statement(s) targeting admin.db_backup_history to preserve upload history.");
                }

                Map<String, Object> r = new LinkedHashMap<>();
                r.put("imported", true);
                r.put("fileFormat", "SQL");
                r.put("mode", "SQL_SCRIPT");
                r.put("statementsExecuted", executedTotal);
                r.put("statementCounts", executedCounts);
                r.put("tablesImported", tables.size());
                r.put("totalRows", executedCounts.getOrDefault("INSERT", 0L));
                r.put("schemas", new ArrayList<>(schemas));
                r.put("warnings", warnings);
                return r;
            });

            if (txResult == null) throw new IllegalStateException("SQL import returned no result.");
            long durationMs = System.currentTimeMillis() - started;
            int tblCount = ((Number) txResult.get("tablesImported")).intValue();
            long rowCount = ((Number) txResult.get("totalRows")).longValue();
            @SuppressWarnings("unchecked")
            List<String> touchedSchemas = (List<String>) txResult.get("schemas");
            String schemaStr = String.join(",", touchedSchemas);

            saveHistory(actor, "IMPORT", fileName, fileSize, "SQL", schemaStr, null,
                    tblCount, rowCount, durationMs, "SUCCESS", null);
            audit.log(req, "IMPORT_DATABASE", "DATABASE", null,
                    "Imported [SQL] " + txResult.get("statementsExecuted") + " statements ("
                            + tblCount + " tables, " + rowCount + " inserts) from " + fileName + " in " + durationMs + "ms");

            txResult.put("fileName", fileName);
            txResult.put("durationMs", durationMs);
            return ResponseEntity.ok(txResult);
        } catch (Exception ex) {
            long durationMs = System.currentTimeMillis() - started;
            String errMsg = ex.getMessage() != null ? ex.getMessage() : "SQL import failed.";
            saveHistory(actor, "IMPORT", fileName, fileSize, "SQL", null, null, 0, 0, durationMs, "FAILED", errMsg);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("message", "SQL import failed and ALL changes were rolled back: " + errMsg));
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> parseStructuredBackup(String format, byte[] bytes) throws IOException {
        if ("CSV_ZIP".equals(format)) {
            return DatabaseImportParsers.parseCsvZip(bytes, objectMapper);
        }
        if ("XML".equals(format)) {
            return DatabaseImportParsers.parseXml(bytes);
        }
        String text = new String(bytes, StandardCharsets.UTF_8);
        try {
            Map<String, Object> parsed = objectMapper.readValue(text, Map.class);
            if (!JSON_BACKUP_FORMAT.equals(parsed.get("format"))) {
                throw new IllegalArgumentException("Invalid JSON backup: expected format '" + JSON_BACKUP_FORMAT + "'.");
            }
            if (!(parsed.get("data") instanceof Map<?, ?>)) {
                throw new IllegalArgumentException("Invalid JSON backup: missing 'data' section.");
            }
            return parsed;
        } catch (IllegalArgumentException ex) {
            throw ex;
        } catch (Exception ex) {
            throw new IllegalArgumentException("Could not parse JSON backup file: " + ex.getMessage());
        }
    }

    @SuppressWarnings("unchecked")
    private Map<String, Object> executeStructuredImport(
            Map<String, Object> data, List<String> selectedSchemas, String importMode) throws SQLException {
        List<String> warnings = new ArrayList<>();
        List<Map<String, Object>> importedTables = new ArrayList<>();
        long totalInserted = 0;

        Connection conn = DataSourceUtils.getConnection(dataSource);
        try {
            List<TableKey> targetTableKeys = new ArrayList<>();
            Map<TableKey, Map<String, Object>> tablePayloadByKey = new LinkedHashMap<>();
            Map<TableKey, List<ColumnMeta>> targetColsByKey = new LinkedHashMap<>();
            Map<TableKey, List<String>> targetPkByKey = new LinkedHashMap<>();

            for (String schema : selectedSchemas) {
                Object rawSchema = data.get(schema);
                if (!(rawSchema instanceof Map<?, ?> tablesMap)) continue;
                Set<String> existingTables = new HashSet<>(listTables(conn, schema));

                for (Map.Entry<?, ?> entry : tablesMap.entrySet()) {
                    String table = String.valueOf(entry.getKey());
                    if (EXCLUDED_TABLES.contains(schema + "." + table)) continue;
                    if (!(entry.getValue() instanceof Map<?, ?> tObj)) continue;
                    if (!existingTables.contains(table)) {
                        warnings.add("Skipped missing target table: " + schema + "." + table);
                        continue;
                    }
                    TableKey key = new TableKey(schema, table);
                    targetTableKeys.add(key);
                    tablePayloadByKey.put(key, (Map<String, Object>) tObj);
                    targetColsByKey.put(key, listColumns(conn, schema, table));
                    targetPkByKey.put(key, listPrimaryKeyColumns(conn, schema, table));
                }
            }

            if (targetTableKeys.isEmpty()) {
                Map<String, Object> fail = new LinkedHashMap<>();
                fail.put("imported", false);
                fail.put("message", "No matching tables found for the selected schemas in this backup file.");
                return fail;
            }

            List<TableKey> orderedTables = sortByForeignKeys(conn, targetTableKeys);

            if ("REPLACE".equals(importMode)) {
                String truncateList = orderedTables.stream()
                        .map(TableKey::qualified)
                        .collect(Collectors.joining(", "));
                try (Statement st = conn.createStatement()) {
                    st.execute("TRUNCATE TABLE " + truncateList + " RESTART IDENTITY CASCADE");
                }
            }

            for (TableKey key : orderedTables) {
                Map<String, Object> tObj = tablePayloadByKey.get(key);
                List<ColumnMeta> targetCols = targetColsByKey.get(key);
                List<String> pkCols = targetPkByKey.get(key);
                Map<String, ColumnMeta> targetColMap = targetCols.stream()
                        .filter(c -> !c.generated())
                        .collect(Collectors.toMap(ColumnMeta::name, c -> c, (a, b) -> a, LinkedHashMap::new));

                List<Map<String, Object>> rows = tObj.get("rows") instanceof List<?> r
                        ? (List<Map<String, Object>>) r
                        : List.of();
                Map<String, Object> rawTypes = tObj.get("columnTypes") instanceof Map<?, ?> ct
                        ? (Map<String, Object>) ct
                        : Map.of();

                if (rows.isEmpty()) {
                    importedTables.add(Map.of("schema", key.schema(), "table", key.table(), "rows", 0));
                    continue;
                }

                LinkedHashSet<String> colsToInsert = new LinkedHashSet<>();
                for (Map<String, Object> row : rows) {
                    for (String col : row.keySet()) {
                        if (targetColMap.containsKey(col)) colsToInsert.add(col);
                    }
                }
                if (colsToInsert.isEmpty()) {
                    warnings.add("Skipped " + key.plain() + ": no matching writable columns.");
                    continue;
                }

                List<String> colList = new ArrayList<>(colsToInsert);
                String insertSql = buildInsertSql(key, colList, targetColMap, pkCols, importMode);
                long insertedForTable = 0;

                try (PreparedStatement ps = conn.prepareStatement(insertSql)) {
                    for (Map<String, Object> row : rows) {
                        for (int i = 0; i < colList.size(); i++) {
                            String col = colList.get(i);
                            ColumnMeta meta = targetColMap.get(col);
                            Object rawVal = row.get(col);
                            String typeHint = rawTypes.get(col) != null ? String.valueOf(rawTypes.get(col)) : "";
                            bindParameter(ps, i + 1, rawVal, meta, typeHint);
                        }
                        ps.addBatch();
                        insertedForTable++;
                        if (insertedForTable % 250 == 0) {
                            ps.executeBatch();
                        }
                    }
                    ps.executeBatch();
                }

                resetSequences(conn, key, targetCols);
                totalInserted += insertedForTable;
                importedTables.add(Map.of("schema", key.schema(), "table", key.table(), "rows", insertedForTable));
            }
        } finally {
            DataSourceUtils.releaseConnection(conn, dataSource);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("imported", true);
        res.put("tablesImported", importedTables.size());
        res.put("totalRows", totalInserted);
        res.put("tables", importedTables);
        res.put("warnings", warnings);
        return res;
    }

    private void saveHistory(
            AdminSessionService.AdminSession actor,
            String operationType,
            String fileName,
            long fileSizeBytes,
            String importMode,
            String schemas,
            String sourceMode,
            int tablesCount,
            long rowsCount,
            long durationMs,
            String status,
            String errorMessage) {
        try {
            DbBackupHistory h = new DbBackupHistory();
            h.setOperationType(operationType);
            h.setFileName(fileName != null && fileName.length() > 250 ? fileName.substring(0, 250) : (fileName != null ? fileName : "backup"));
            h.setFileSizeBytes(fileSizeBytes);
            h.setImportMode(importMode);
            h.setSchemas(schemas != null && schemas.length() > 115 ? schemas.substring(0, 115) : schemas);
            h.setSourceMode(sourceMode);
            h.setTablesCount(tablesCount);
            h.setRowsCount(rowsCount);
            h.setDurationMs(durationMs);
            h.setStatus(status);
            h.setErrorMessage(errorMessage != null && errorMessage.length() > 790 ? errorMessage.substring(0, 790) : errorMessage);
            if (actor != null) {
                h.setActorUserId(actor.userId());
                h.setActorUsername(actor.username());
                h.setActorName(actor.fullName());
                h.setActorRole(actor.role());
            }
            historyRepo.save(h);
        } catch (Exception ignored) {
            // Never mask primary export/import outcome
        }
    }

    private List<String> resolveSchemas(String raw) {
        if (raw == null || raw.isBlank()) {
            return new ArrayList<>(CORE_SCHEMAS);
        }
        if ("ALL".equalsIgnoreCase(raw.trim())) {
            return new ArrayList<>(ALLOWED_SCHEMAS);
        }
        return Arrays.stream(raw.split(","))
                .map(String::trim)
                .map(String::toLowerCase)
                .filter(ALLOWED_SCHEMA_SET::contains)
                .distinct()
                .toList();
    }

    private boolean containsTable(Map<String, Object> data, String schema, String table) {
        Object s = data.get(schema);
        return s instanceof Map<?, ?> sm && sm.containsKey(table);
    }

    private boolean hasActiveSuperAdminInBackup(Map<String, Object> data) {
        Object adminSchema = data.get("admin");
        if (!(adminSchema instanceof Map<?, ?> am)) return false;
        Object usersTable = am.get("admin_user");
        if (!(usersTable instanceof Map<?, ?> ut)) return false;
        Object rowsObj = ut.get("rows");
        if (!(rowsObj instanceof List<?> rows)) return false;
        for (Object rObj : rows) {
            if (!(rObj instanceof Map<?, ?> r)) continue;
            String role = r.get("role") != null ? String.valueOf(r.get("role")) : "";
            Object active = r.get("is_active");
            boolean isActive = Boolean.TRUE.equals(active) || "true".equalsIgnoreCase(String.valueOf(active));
            if ("SUPER_ADMIN".equalsIgnoreCase(role) && isActive) return true;
        }
        return false;
    }

    private List<String> listTables(Connection conn, String schema) throws SQLException {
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
                    if (!EXCLUDED_TABLES.contains(schema + "." + name)) tables.add(name);
                }
            }
        }
        return tables;
    }

    private List<ColumnMeta> listColumns(Connection conn, String schema, String table) throws SQLException {
        List<ColumnMeta> cols = new ArrayList<>();
        String sql = """
                SELECT column_name, data_type, udt_name, COALESCE(is_generated, 'NEVER')
                FROM information_schema.columns
                WHERE table_schema = ? AND table_name = ?
                ORDER BY ordinal_position
                """;
        try (PreparedStatement ps = conn.prepareStatement(sql)) {
            ps.setString(1, schema);
            ps.setString(2, table);
            try (ResultSet rs = ps.executeQuery()) {
                while (rs.next()) {
                    cols.add(new ColumnMeta(
                            rs.getString(1),
                            rs.getString(2),
                            rs.getString(3),
                            "ALWAYS".equalsIgnoreCase(rs.getString(4))));
                }
            }
        }
        return cols;
    }

    private List<String> listPrimaryKeyColumns(Connection conn, String schema, String table) throws SQLException {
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

    private long countRows(Connection conn, String schema, String table) throws SQLException {
        String sql = "SELECT COUNT(*) FROM " + quoteIdent(schema) + "." + quoteIdent(table);
        try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            return rs.next() ? rs.getLong(1) : 0L;
        }
    }

    private List<Map<String, Object>> dumpRows(
            Connection conn, String schema, String table, List<ColumnMeta> cols, List<String> pkCols) throws SQLException {
        String colExpr = cols.stream().map(c -> quoteIdent(c.name())).collect(Collectors.joining(", "));
        String orderBy = pkCols.isEmpty()
                ? ""
                : " ORDER BY " + pkCols.stream().map(AdminDatabaseController::quoteIdent).collect(Collectors.joining(", "));
        String sql = "SELECT " + colExpr + " FROM " + quoteIdent(schema) + "." + quoteIdent(table) + orderBy;

        List<Map<String, Object>> rows = new ArrayList<>();
        try (Statement st = conn.createStatement(); ResultSet rs = st.executeQuery(sql)) {
            while (rs.next()) {
                Map<String, Object> row = new LinkedHashMap<>();
                for (int i = 0; i < cols.size(); i++) {
                    row.put(cols.get(i).name(), serializeValue(rs, i + 1, cols.get(i)));
                }
                rows.add(row);
            }
        }
        return rows;
    }

    private Object serializeValue(ResultSet rs, int index, ColumnMeta col) throws SQLException {
        Object val = rs.getObject(index);
        if (val == null) return null;

        String dt = col.dataType().toLowerCase();
        String udt = col.udtName().toLowerCase();

        if ("bytea".equals(dt) || "bytea".equals(udt)) {
            byte[] bytes = rs.getBytes(index);
            return bytes != null ? Base64.getEncoder().encodeToString(bytes) : null;
        }
        if (val instanceof Timestamp ts) {
            if ("timestamptz".equals(udt) || dt.contains("with time zone")) return ts.toInstant().toString();
            return ts.toLocalDateTime().toString();
        }
        if (val instanceof Date d) return d.toLocalDate().toString();
        if (val instanceof Time t) return t.toLocalTime().toString();
        if ("json".equals(dt) || "jsonb".equals(dt) || "json".equals(udt) || "jsonb".equals(udt)) {
            return rs.getString(index);
        }
        if (val instanceof byte[] bytes) return Base64.getEncoder().encodeToString(bytes);
        if (val instanceof UUID uuid) return uuid.toString();
        if (val instanceof Number || val instanceof Boolean || val instanceof String) return val;
        return String.valueOf(val);
    }

    private String buildInsertSql(
            TableKey key, List<String> cols, Map<String, ColumnMeta> colMap, List<String> pkCols, String mode) {
        String colSql = cols.stream().map(AdminDatabaseController::quoteIdent).collect(Collectors.joining(", "));
        String placeholders = cols.stream()
                .map(c -> {
                    ColumnMeta m = colMap.get(c);
                    String dt = m != null ? m.dataType().toLowerCase() : "";
                    String udt = m != null ? m.udtName().toLowerCase() : "";
                    if ("jsonb".equals(dt) || "jsonb".equals(udt)) return "CAST(? AS jsonb)";
                    if ("json".equals(dt) || "json".equals(udt)) return "CAST(? AS json)";
                    if ("uuid".equals(dt) || "uuid".equals(udt)) return "CAST(? AS uuid)";
                    return "?";
                })
                .collect(Collectors.joining(", "));
        String base = "INSERT INTO " + key.qualified() + " (" + colSql + ") VALUES (" + placeholders + ")";

        if (!"MERGE".equals(mode) || pkCols.isEmpty() || !cols.containsAll(pkCols)) return base;

        String conflictCols = pkCols.stream().map(AdminDatabaseController::quoteIdent).collect(Collectors.joining(", "));
        List<String> updateCols = cols.stream().filter(c -> !pkCols.contains(c)).toList();
        if (updateCols.isEmpty()) return base + " ON CONFLICT (" + conflictCols + ") DO NOTHING";
        String updates = updateCols.stream()
                .map(c -> quoteIdent(c) + " = EXCLUDED." + quoteIdent(c))
                .collect(Collectors.joining(", "));
        return base + " ON CONFLICT (" + conflictCols + ") DO UPDATE SET " + updates;
    }

    private void bindParameter(PreparedStatement ps, int index, Object val, ColumnMeta meta, String typeHint) throws SQLException {
        if (val == null) {
            ps.setObject(index, null);
            return;
        }
        String dt = meta.dataType().toLowerCase();
        String udt = meta.udtName().toLowerCase();
        String text = String.valueOf(val);

        if ("bytea".equals(dt) || "bytea".equals(udt) || typeHint.contains("bytea")) {
            ps.setBytes(index, Base64.getDecoder().decode(text));
            return;
        }
        if ("boolean".equals(dt) || "bool".equals(udt)) {
            ps.setBoolean(index, val instanceof Boolean bool ? bool : Boolean.parseBoolean(text));
            return;
        }
        if ("smallint".equals(dt) || "int2".equals(udt)) {
            ps.setShort(index, val instanceof Number n ? n.shortValue() : Short.parseShort(text.trim()));
            return;
        }
        if ("integer".equals(dt) || "int4".equals(udt)) {
            ps.setInt(index, val instanceof Number n ? n.intValue() : Integer.parseInt(text.trim()));
            return;
        }
        if ("bigint".equals(dt) || "int8".equals(udt)) {
            ps.setLong(index, val instanceof Number n ? n.longValue() : Long.parseLong(text.trim()));
            return;
        }
        if ("numeric".equals(dt) || "decimal".equals(dt)) {
            ps.setBigDecimal(index, new BigDecimal(text.trim()));
            return;
        }
        if ("real".equals(dt) || "float4".equals(udt)) {
            ps.setFloat(index, val instanceof Number n ? n.floatValue() : Float.parseFloat(text.trim()));
            return;
        }
        if ("double precision".equals(dt) || "float8".equals(udt)) {
            ps.setDouble(index, val instanceof Number n ? n.doubleValue() : Double.parseDouble(text.trim()));
            return;
        }
        if ("date".equals(dt)) {
            ps.setDate(index, Date.valueOf(LocalDate.parse(text.trim().substring(0, 10))));
            return;
        }
        if (dt.startsWith("time ") || "time".equals(dt)) {
            ps.setTime(index, Time.valueOf(LocalTime.parse(text.trim())));
            return;
        }
        if ("timestamptz".equals(udt) || dt.contains("with time zone")) {
            Instant instant;
            try {
                instant = OffsetDateTime.parse(text.trim()).toInstant();
            } catch (Exception e) {
                try {
                    instant = Instant.parse(text.trim());
                } catch (Exception e2) {
                    instant = LocalDateTime.parse(text.trim().replace(' ', 'T')).toInstant(ZoneOffset.UTC);
                }
            }
            ps.setTimestamp(index, Timestamp.from(instant));
            return;
        }
        if (dt.startsWith("timestamp")) {
            String norm = text.trim().replace(' ', 'T');
            if (norm.endsWith("Z") || norm.matches(".*[+-]\\d{2}:\\d{2}$")) {
                ps.setTimestamp(index, Timestamp.from(OffsetDateTime.parse(norm).toInstant()));
            } else {
                ps.setTimestamp(index, Timestamp.valueOf(LocalDateTime.parse(norm)));
            }
            return;
        }
        if ("uuid".equals(dt) || "uuid".equals(udt)) {
            ps.setString(index, text.trim());
            return;
        }
        if ("json".equals(dt) || "jsonb".equals(dt) || "json".equals(udt) || "jsonb".equals(udt)) {
            ps.setString(index, val instanceof String s ? s : toJsonString(val));
            return;
        }
        if (val instanceof Map<?, ?> || val instanceof List<?>) {
            ps.setString(index, toJsonString(val));
            return;
        }
        ps.setObject(index, text, Types.VARCHAR);
    }

    private String toJsonString(Object val) throws SQLException {
        try {
            return objectMapper.writeValueAsString(val);
        } catch (Exception e) {
            throw new SQLException("Failed to serialize JSON column value: " + e.getMessage(), e);
        }
    }

    private List<TableKey> sortByForeignKeys(Connection conn, List<TableKey> keys) throws SQLException {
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
        for (TableKey k : keys) topoVisit(k.plain(), deps, byPlain, visited, visiting, result);
        return result;
    }

    private void topoVisit(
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

    private void resetSequences(Connection conn, TableKey key, List<ColumnMeta> cols) throws SQLException {
        for (ColumnMeta c : cols) {
            String dt = c.dataType().toLowerCase();
            if (!dt.equals("bigint") && !dt.equals("integer") && !dt.equals("smallint")) continue;
            String seqName = null;
            try (PreparedStatement ps = conn.prepareStatement("SELECT pg_get_serial_sequence(?, ?)")) {
                ps.setString(1, key.qualified());
                ps.setString(2, c.name());
                try (ResultSet rs = ps.executeQuery()) {
                    if (rs.next()) seqName = rs.getString(1);
                }
            }
            if (seqName == null || seqName.isBlank()) continue;
            String resetSql = "SELECT setval(?, COALESCE((SELECT MAX(" + quoteIdent(c.name())
                    + ") FROM " + key.qualified() + "), 1), (SELECT COUNT(*) > 0 FROM " + key.qualified() + "))";
            try (PreparedStatement ps = conn.prepareStatement(resetSql)) {
                ps.setString(1, seqName);
                ps.execute();
            }
        }
    }

    private static String quoteIdent(String ident) {
        return "\"" + ident.replace("\"", "\"\"") + "\"";
    }
}
