package com.aarogyam.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "db_backup_history", schema = "admin")
public class DbBackupHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "operation_type", nullable = false, length = 20)
    private String operationType;

    @Column(name = "file_name", nullable = false, length = 255)
    private String fileName;

    @Column(name = "file_size_bytes", nullable = false)
    private long fileSizeBytes;

    @Column(name = "import_mode", length = 20)
    private String importMode;

    @Column(length = 120)
    private String schemas;

    @Column(name = "source_mode", length = 20)
    private String sourceMode;

    @Column(name = "tables_count", nullable = false)
    private int tablesCount;

    @Column(name = "rows_count", nullable = false)
    private long rowsCount;

    @Column(name = "duration_ms", nullable = false)
    private long durationMs;

    @Column(nullable = false, length = 20)
    private String status = "SUCCESS";

    @Column(name = "error_message", length = 800)
    private String errorMessage;

    @Column(name = "actor_user_id")
    private Long actorUserId;

    @Column(name = "actor_username", length = 120)
    private String actorUsername;

    @Column(name = "actor_name", length = 120)
    private String actorName;

    @Column(name = "actor_role", length = 40)
    private String actorRole;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Long getId() { return id; }
    public String getOperationType() { return operationType; }
    public void setOperationType(String v) { this.operationType = v; }
    public String getFileName() { return fileName; }
    public void setFileName(String v) { this.fileName = v; }
    public long getFileSizeBytes() { return fileSizeBytes; }
    public void setFileSizeBytes(long v) { this.fileSizeBytes = v; }
    public String getImportMode() { return importMode; }
    public void setImportMode(String v) { this.importMode = v; }
    public String getSchemas() { return schemas; }
    public void setSchemas(String v) { this.schemas = v; }
    public String getSourceMode() { return sourceMode; }
    public void setSourceMode(String v) { this.sourceMode = v; }
    public int getTablesCount() { return tablesCount; }
    public void setTablesCount(int v) { this.tablesCount = v; }
    public long getRowsCount() { return rowsCount; }
    public void setRowsCount(long v) { this.rowsCount = v; }
    public long getDurationMs() { return durationMs; }
    public void setDurationMs(long v) { this.durationMs = v; }
    public String getStatus() { return status; }
    public void setStatus(String v) { this.status = v; }
    public String getErrorMessage() { return errorMessage; }
    public void setErrorMessage(String v) { this.errorMessage = v; }
    public Long getActorUserId() { return actorUserId; }
    public void setActorUserId(Long v) { this.actorUserId = v; }
    public String getActorUsername() { return actorUsername; }
    public void setActorUsername(String v) { this.actorUsername = v; }
    public String getActorName() { return actorName; }
    public void setActorName(String v) { this.actorName = v; }
    public String getActorRole() { return actorRole; }
    public void setActorRole(String v) { this.actorRole = v; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime v) { this.createdAt = v; }
}
