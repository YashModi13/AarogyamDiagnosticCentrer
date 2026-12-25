import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

interface SchemaSummary {
  schema: string;
  tableCount: number;
  rowCount: number;
  tables: { table: string; rows: number }[];
}

interface BackupSummary {
  mode: string;
  isLocal: boolean;
  canExport: boolean;
  canImport: boolean;
  canRestart: boolean;
  defaultExportFormat?: string;
  defaultImportFormat?: string;
  startedAt?: string;
  uptimeSeconds?: number;
  restarting?: boolean;
  restartCount?: number;
  totalTables: number;
  totalRows: number;
  schemas: SchemaSummary[];
  generatedAt: string;
}

type ExportFormat = 'SQL' | 'SQL_DATA_ONLY' | 'JSON' | 'CSV_ZIP' | 'XML';

@Component({
  selector: 'app-database-backup',
  imports: [FormsModule, PaginatorComponent],
  template: `
    @if (!api.hasPage('DB_BACKUP')) {
      <div class="card" style="text-align:center;padding:40px">
        <h3>Access Restricted</h3>
        <p class="muted">Your role (<b>{{ api.role() }}</b>) does not have <code>DB_BACKUP</code> page permission.</p>
      </div>
    } @else {
      <div class="page-head">
        <div>
          <h2>Database Export &amp; Import</h2>
          <p class="muted">Whole Aarogyam PostgreSQL backup &amp; restore in <b>.sql (default)</b>, <code>.json</code>, <code>.zip (CSV)</code>, and <code>.xml</code> with role- &amp; permission-based access</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          @if (summary(); as s) {
            <span class="pill" [class.pill-blue]="s.isLocal" [class.pill-green]="!s.isLocal">
              {{ s.mode }} DB
            </span>
          }
          <span class="pill" [class.pill-green]="canExport()" [class.pill-gray]="!canExport()">
            Export: {{ canExport() ? 'Allowed' : 'Restricted' }}
          </span>
          <span class="pill" [class.pill-green]="canImport()" [class.pill-gray]="!canImport()">
            Import: {{ canImport() ? 'Allowed' : 'Restricted' }}
          </span>
          <span class="pill" [class.pill-green]="canRestart()" [class.pill-gray]="!canRestart()">
            Restart: {{ canRestart() ? 'Allowed' : 'Restricted' }}
          </span>
          <button type="button" class="btn btn-outline btn-sm" (click)="loadSummary()" [disabled]="loading() || restarting()">
            ↻ Refresh
          </button>
        </div>
      </div>

      @if (errorMsg()) {
        <div class="card" style="margin-bottom:16px;border:1px solid var(--soft-red-border);background:var(--soft-red-bg);color:var(--soft-red-text);padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px">
          <span><strong>Error:</strong> {{ errorMsg() }}</span>
          <button type="button" class="btn btn-outline btn-sm" (click)="errorMsg.set('')">✕</button>
        </div>
      }

      @if (successMsg()) {
        <div class="card" style="margin-bottom:16px;border:1px solid var(--soft-green-border);background:var(--soft-green-bg);color:var(--soft-green-text);padding:12px 16px;display:flex;justify-content:space-between;align-items:center;gap:12px">
          <span><strong>Done:</strong> {{ successMsg() }}</span>
          <button type="button" class="btn btn-outline btn-sm" (click)="successMsg.set('')">✕</button>
        </div>
      }

      <!-- Overview Stats -->
      @if (summary(); as s) {
        <div class="stat-grid" style="margin-bottom:20px">
          <div class="card stat-card">
            <span class="muted">Total Tables</span>
            <strong>{{ s.totalTables }}</strong>
            <small class="pill pill-blue">{{ s.schemas.length }} Schemas</small>
          </div>
          <div class="card stat-card">
            <span class="muted">Total Records</span>
            <strong>{{ s.totalRows }}</strong>
            <small class="pill pill-green">Live Count</small>
          </div>
          @for (sc of s.schemas; track sc.schema) {
            <div class="card stat-card">
              <span class="muted">Schema: <code>{{ sc.schema }}</code></span>
              <strong>{{ sc.rowCount }}</strong>
              <small class="pill pill-gray">{{ sc.tableCount }} Tables</small>
            </div>
          }
        </div>
      }

      <!-- Backend Service Restart Control -->
      <section class="card" style="margin-bottom:20px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap;padding:16px 18px">
        <div style="flex:1;min-width:260px">
          <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin-bottom:4px">
            <h3 style="margin:0;font-size:1.02rem;color:var(--indigo)">🔄 Backend Service Control</h3>
            <span class="pill" [class.pill-green]="!restarting()" [class.pill-blue]="restarting()">
              {{ restarting() ? 'RESTARTING...' : 'ONLINE' }}
            </span>
            <span class="pill" [class.pill-green]="canRestart()" [class.pill-red]="!canRestart()">
              RESTART_BACKEND
            </span>
          </div>
          @if (summary(); as s) {
            <p class="muted" style="margin:0;font-size:.82rem">
              Started: <b>{{ formatTime(s.startedAt || '') || '—' }}</b> ·
              Uptime: <b>{{ formatUptime(s.uptimeSeconds || 0) }}</b> ·
              Restarts: <b>{{ s.restartCount || 0 }}</b>
            </p>
          } @else {
            <p class="muted" style="margin:0;font-size:.82rem">Gracefully reloads the Spring Boot context, DB pool, and Liquibase migrations.</p>
          }
          @if (restartStatusMsg()) {
            <small style="display:block;margin-top:6px;color:var(--indigo);font-weight:600">{{ restartStatusMsg() }}</small>
          }
        </div>
        <div>
          @if (!canRestart()) {
            <small class="muted">Requires <code>RESTART_BACKEND</code> permission</small>
          } @else {
            <button
              type="button"
              class="btn btn-coral"
              (click)="confirmRestartBackend()"
              [disabled]="restarting()"
            >
              {{ restarting() ? 'Restarting Backend...' : '🔄 Restart Backend Service' }}
            </button>
          }
        </div>
      </section>

      <div class="two-col">
        <!-- EXPORT PANEL -->
        <section class="card panel">
          <div class="panel-head">
            <div>
              <h3>⬇️ Export Whole Database</h3>
              <p class="muted">Default format is full <b>.sql</b> (DROP, CREATE, INDEX, INSERT, FK &amp; sequence reset). Also supports JSON, CSV ZIP, and XML.</p>
            </div>
            <span class="pill" [class.pill-green]="canExport()" [class.pill-red]="!canExport()">
              EXPORT_DATABASE
            </span>
          </div>

          @if (!canExport()) {
            <div class="restricted-box">
              <strong>Export Permission Required</strong>
              <p class="muted">Ask a <b>SUPER_ADMIN</b> to enable the <code>EXPORT_DATABASE</code> action for role <code>{{ api.role() }}</code> under Staff Users &amp; Roles.</p>
            </div>
          } @else {
            <div>
              <label style="font-size:.82rem;font-weight:700;display:block;margin-bottom:6px">Export Format</label>
              <div class="format-grid">
                @for (f of exportFormats; track f.code) {
                  <button
                    type="button"
                    class="format-pill"
                    [class.active]="exportFormat() === f.code"
                    (click)="exportFormat.set(f.code)"
                  >
                    <strong>{{ f.label }}</strong>
                    <small>{{ f.ext }}</small>
                  </button>
                }
              </div>
              <small class="muted" style="display:block;margin-top:6px">{{ activeFormatDesc() }}</small>
            </div>

            @if (exportFormat() === 'SQL') {
              <div class="sql-opts-box">
                <label style="font-size:.8rem;font-weight:700;display:block;margin-bottom:6px">SQL Script Contents</label>
                <div class="sql-opts-grid">
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeDrop" /> <span>DROP TABLE IF EXISTS</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeCreate" /> <span>CREATE SCHEMA / TABLE</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeIndexes" /> <span>CREATE INDEX</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeForeignKeys" /> <span>FOREIGN KEY Constraints</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeInsert" /> <span>INSERT Data Rows</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeSequences" /> <span>Sequence setval()</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeDelete" [disabled]="sqlOpts.includeDrop" /> <span>DELETE Data (if no DROP)</span></label>
                  <label class="opt-check"><input type="checkbox" [(ngModel)]="sqlOpts.includeTransaction" /> <span>BEGIN / COMMIT Wrapper</span></label>
                </div>
              </div>
            }

            <div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px">
                <label style="font-size:.82rem;font-weight:700;margin:0">Schemas to Export</label>
                <div style="display:flex;gap:6px">
                  <button type="button" class="btn btn-outline btn-sm" (click)="selectCoreSchemas()">Core (4)</button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="selectAllExport()">Whole DB (All)</button>
                </div>
              </div>
              <div class="schema-select-grid">
                @for (sc of availableSchemas(); track sc) {
                  <label class="schema-chip" [class.checked]="exportSchemas().includes(sc)">
                    <input type="checkbox" [checked]="exportSchemas().includes(sc)" (change)="toggleExportSchema(sc)" />
                    <div>
                      <strong>{{ sc }}</strong>
                      <small class="muted">{{ schemaRowCount(sc) }} rows</small>
                    </div>
                  </label>
                }
              </div>
            </div>

            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin-top:4px">
              <button
                type="button"
                class="btn btn-primary"
                (click)="runExport()"
                [disabled]="exporting() || exportSchemas().length === 0"
              >
                {{ exporting() ? 'Generating Backup...' : '⬇️ Download Whole Database (' + activeFormatExt() + ')' }}
              </button>
            </div>
          }
        </section>

        <!-- IMPORT PANEL -->
        <section class="card panel">
          <div class="panel-head">
            <div>
              <h3>⬆️ Import / Restore Database</h3>
              <p class="muted">Upload a <b>.sql (default)</b>, <code>.json</code>, <code>.zip (CSV)</code>, or <code>.xml</code> backup, preview first, then execute in one safe transaction.</p>
            </div>
            <span class="pill" [class.pill-green]="canImport()" [class.pill-red]="!canImport()">
              IMPORT_DATABASE
            </span>
          </div>

          @if (!canImport()) {
            <div class="restricted-box">
              <strong>Import Permission Required</strong>
              <p class="muted">Ask a <b>SUPER_ADMIN</b> to enable the <code>IMPORT_DATABASE</code> action for role <code>{{ api.role() }}</code> under Staff Users &amp; Roles.</p>
            </div>
          } @else {
            <div class="upload-box">
              <label for="backupFileInput" style="font-weight:700;display:block;margin-bottom:6px">
                Select Backup File (default: <code>.sql</code> — also <code>.json</code>, <code>.zip</code>, <code>.xml</code>)
              </label>
              <input id="backupFileInput" type="file" [accept]="importAccept" (change)="onFileSelected($event)" />
              @if (previewing()) {
                <small class="muted" style="display:block;margin-top:6px">Analyzing and validating backup file...</small>
              }
            </div>

            @if (preview(); as p) {
              <div class="preview-box">
                <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px">
                  <strong>Preview: <code>{{ p.fileName }}</code></strong>
                  <span class="pill pill-blue">{{ p.fileFormat || 'BACKUP' }} · {{ formatBytes(p.fileSizeBytes) }}</span>
                </div>

                @if (p.fileFormat === 'SQL') {
                  <div class="meta-grid">
                    <div><small class="muted">Total Statements</small><br><b>{{ p.totalStatements }}</b></div>
                    <div><small class="muted">Tables Referenced</small><br><b>{{ p.matchedTables }}</b></div>
                    <div><small class="muted">INSERT Rows</small><br><b>{{ p.totalRows }}</b></div>
                    <div><small class="muted">Schemas</small><br><b>{{ (p.referencedSchemas || []).join(', ') || '—' }}</b></div>
                  </div>
                  @if (objectEntries(p.statementCounts).length > 0) {
                    <div style="display:flex;flex-wrap:wrap;gap:6px;margin-top:10px">
                      @for (entry of objectEntries(p.statementCounts); track entry[0]) {
                        <span class="pill pill-gray">{{ entry[0] }}: {{ entry[1] }}</span>
                      }
                    </div>
                  }
                  <div class="warn-box" style="margin-top:10px">
                    <div>ℹ️ Full SQL script runs inside a <b>single PostgreSQL transaction</b>. If any statement fails, ALL DROP/CREATE/DELETE/INSERT changes roll back automatically.</div>
                  </div>
                } @else {
                  <div class="meta-grid">
                    <div><small class="muted">Exported At</small><br><b>{{ formatTime(p.exportedAt) || '—' }}</b></div>
                    <div><small class="muted">Exported By</small><br><b>{{ p.exportedBy || '—' }}</b></div>
                    <div><small class="muted">Source DB</small><br><b>{{ p.sourceMode || '—' }}</b></div>
                    <div><small class="muted">Matched</small><br><b>{{ p.matchedTables }} tables · {{ p.totalRows }} rows</b></div>
                  </div>

                  <div style="margin-top:12px">
                    <label style="font-size:.82rem;font-weight:700;display:block;margin-bottom:6px">Schemas to Restore</label>
                    <div class="schema-select-grid">
                      @for (sp of p.schemas; track sp.schema) {
                        <label class="schema-chip" [class.checked]="importSchemas().includes(sp.schema)">
                          <input type="checkbox" [checked]="importSchemas().includes(sp.schema)" (change)="toggleImportSchema(sp.schema)" />
                          <div>
                            <strong>{{ sp.schema }}</strong>
                            <small class="muted">{{ sp.rowCount }} rows ({{ sp.tableCount }} tbl)</small>
                          </div>
                        </label>
                      }
                    </div>
                  </div>

                  <div style="margin-top:12px">
                    <label style="font-size:.82rem;font-weight:700;display:block;margin-bottom:6px">Import Mode</label>
                    <div class="mode-grid">
                      <label class="mode-card" [class.active]="importMode === 'MERGE'">
                        <input type="radio" name="importMode" value="MERGE" [(ngModel)]="importMode" />
                        <div>
                          <strong>MERGE (Safe Upsert)</strong>
                          <small class="muted">Keeps existing rows and inserts/updates matching primary keys.</small>
                        </div>
                      </label>
                      <label class="mode-card danger" [class.active]="importMode === 'REPLACE'">
                        <input type="radio" name="importMode" value="REPLACE" [(ngModel)]="importMode" />
                        <div>
                          <strong>REPLACE (Full Restore)</strong>
                          <small class="muted">Truncates selected tables and restores exact backup data (rolls back on error).</small>
                        </div>
                      </label>
                    </div>
                  </div>
                }

                @if (p.warnings && p.warnings.length > 0) {
                  <div class="warn-box">
                    @for (w of p.warnings; track w) {
                      <div>⚠️ {{ w }}</div>
                    }
                  </div>
                }

                <div style="display:flex;gap:8px;align-items:center;margin-top:14px;flex-wrap:wrap">
                  <button
                    type="button"
                    class="btn"
                    [class.btn-coral]="p.fileFormat === 'SQL' || importMode === 'REPLACE'"
                    [class.btn-primary]="p.fileFormat !== 'SQL' && importMode === 'MERGE'"
                    (click)="runImport()"
                    [disabled]="importing() || (p.fileFormat !== 'SQL' && importSchemas().length === 0)"
                  >
                    @if (importing()) {
                      Executing Import...
                    } @else if (p.fileFormat === 'SQL') {
                      ⬆️ Execute Full SQL Restore (.sql)
                    } @else if (importMode === 'REPLACE') {
                      ⚠️ Restore &amp; Replace Selected Schemas
                    } @else {
                      ⬆️ Merge {{ p.fileFormat }} Into Database
                    }
                  </button>
                  <button type="button" class="btn btn-outline btn-sm" (click)="clearSelection()" [disabled]="importing()">Clear</button>
                </div>
              </div>
            }
          }
        </section>
      </div>

      @if (importResult(); as res) {
        <div class="card table-wrap" style="margin-top:20px">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px">
            <h3 style="color:#166534;margin:0">✅ Last Import Summary ({{ res.fileFormat || res.mode }})</h3>
            <small class="muted">{{ res.fileName }} · {{ res.tablesImported }} tables · {{ res.totalRows }} rows · {{ res.durationMs }}ms</small>
          </div>
          @if (res.fileFormat === 'SQL' && res.statementCounts) {
            <div style="display:flex;flex-wrap:wrap;gap:6px;margin-bottom:8px">
              <span class="pill pill-green">Statements Executed: {{ res.statementsExecuted }}</span>
              @for (entry of objectEntries(res.statementCounts); track entry[0]) {
                <span class="pill pill-blue">{{ entry[0] }}: {{ entry[1] }}</span>
              }
            </div>
          } @else if (res.tables) {
            <table class="data-table">
              <thead>
                <tr><th>Schema</th><th>Table</th><th>Rows Processed</th></tr>
              </thead>
              <tbody>
                @for (t of res.tables; track t.schema + '.' + t.table) {
                  <tr>
                    <td><code>{{ t.schema }}</code></td>
                    <td><strong>{{ t.table }}</strong></td>
                    <td>{{ t.rows }}</td>
                  </tr>
                }
              </tbody>
            </table>
          }
          @if (res.warnings && res.warnings.length > 0) {
            <div class="warn-box">
              @for (w of res.warnings; track w) { <div>⚠️ {{ w }}</div> }
            </div>
          }
        </div>
      }

      <!-- Uploaded DB & Export History -->
      <div class="card table-wrap" style="margin-top:20px">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:12px">
          <div>
            <h3 style="margin:0;font-size:1.05rem;color:var(--indigo)">🕘 Uploaded DB &amp; Backup History</h3>
            <small class="muted">Permanent log of every database upload/import (success &amp; failed) and backup export — preserved across restores</small>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <select [(ngModel)]="historyType" (ngModelChange)="onHistoryFilterChange()" style="width:auto">
              <option value="ALL">All Operations</option>
              <option value="IMPORT">Uploaded / Imports Only</option>
              <option value="EXPORT">Exports Only</option>
            </select>
            <button type="button" class="btn btn-outline btn-sm" (click)="loadHistory()">↻ Refresh History</button>
          </div>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Operation &amp; Format</th>
              <th>File Name &amp; Size</th>
              <th>Schemas</th>
              <th>Tables / Rows</th>
              <th>Duration</th>
              <th>Performed By</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            @for (h of history(); track h.id) {
              <tr>
                <td style="white-space:nowrap"><small class="muted">{{ formatTime(h.createdAt) }}</small></td>
                <td>
                  <span class="pill" [class.pill-blue]="h.operationType === 'EXPORT'" [class.pill-gray]="h.operationType === 'IMPORT'">
                    {{ h.operationType === 'IMPORT' ? '⬆️ IMPORT' : '⬇️ EXPORT' }}
                  </span>
                  @if (h.importMode) {
                    <br><small class="muted" style="font-weight:700">{{ h.importMode }}</small>
                  }
                </td>
                <td style="max-width:260px;word-break:break-word">
                  <code>{{ h.fileName }}</code><br>
                  <small class="muted">{{ formatBytes(h.fileSizeBytes) }}{{ h.sourceMode ? ' · from ' + h.sourceMode : '' }}</small>
                </td>
                <td><small>{{ h.schemas || '—' }}</small></td>
                <td style="white-space:nowrap"><b>{{ h.tablesCount }}</b> tbl · <b>{{ h.rowsCount }}</b> rows</td>
                <td style="white-space:nowrap"><small class="muted">{{ h.durationMs }} ms</small></td>
                <td>
                  <strong>{{ h.actorName || '—' }}</strong><br>
                  <small class="muted">{{ h.actorRole || '' }}</small>
                </td>
                <td style="max-width:220px">
                  <span class="pill" [class.pill-green]="h.status === 'SUCCESS'" [class.pill-red]="h.status !== 'SUCCESS'">
                    {{ h.status }}
                  </span>
                  @if (h.errorMessage) {
                    <br><small style="color:#b91c1c">{{ h.errorMessage }}</small>
                  }
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="muted">No database export or import history recorded yet.</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="historyTotal()" [limit]="historyLimit()" [offset]="historyOffset()" (pageChange)="onHistoryPage($event)" />
      </div>

      <!-- Table Breakdown -->
      @if (summary(); as s) {
        <div class="card table-wrap" style="margin-top:20px">
          <div style="margin-bottom:10px">
            <h3 style="margin:0;font-size:1.05rem;color:var(--indigo)">Database Table Inventory</h3>
            <small class="muted">Live row counts across all managed PostgreSQL schemas</small>
          </div>
          <table class="data-table">
            <thead>
              <tr><th>Schema</th><th>Table Name</th><th>Rows</th></tr>
            </thead>
            <tbody>
              @for (sc of s.schemas; track sc.schema) {
                @for (t of sc.tables; track t.table) {
                  <tr>
                    <td><span class="pill pill-blue">{{ sc.schema }}</span></td>
                    <td><code>{{ t.table }}</code></td>
                    <td><b>{{ t.rows }}</b></td>
                  </tr>
                }
              }
            </tbody>
          </table>
        </div>
      }

      <!-- Custom Confirmation & Progress Modal (replaces native browser confirm()) -->
      @if (confirmModal(); as m) {
        <div class="db-modal-backdrop" (click)="closeModal()">
          <div class="db-modal-card" (click)="$event.stopPropagation()" role="dialog" aria-modal="true" [attr.aria-label]="m.title">
            <div class="db-modal-head" [class.danger]="m.tone === 'danger'" [class.info]="m.tone === 'info'">
              <div class="db-modal-icon">
                @if (restarting() && m.kind === 'RESTART') {
                  <span class="db-spinner"></span>
                } @else {
                  <span>{{ m.icon }}</span>
                }
              </div>
              <div style="flex:1;min-width:0">
                <h3>{{ m.title }}</h3>
                <p>{{ m.subtitle }}</p>
              </div>
              @if (!restarting() && !importing()) {
                <button type="button" class="db-modal-close" (click)="closeModal()" aria-label="Close">✕</button>
              }
            </div>

            <div class="db-modal-body">
              @if (m.meta.length > 0) {
                <div class="db-modal-meta">
                  @for (item of m.meta; track item.label) {
                    <div class="db-meta-item">
                      <span>{{ item.label }}</span>
                      <strong>{{ item.value }}</strong>
                    </div>
                  }
                </div>
              }

              @if (m.highlights.length > 0) {
                <ul class="db-modal-list">
                  @for (h of m.highlights; track h) {
                    <li>{{ h }}</li>
                  }
                </ul>
              }

              @if (m.warning) {
                <div class="db-modal-warning">
                  <span>⚠️</span>
                  <span>{{ m.warning }}</span>
                </div>
              }

              @if (restarting() && m.kind === 'RESTART') {
                <div class="db-progress-box">
                  <span class="db-spinner dark"></span>
                  <div>
                    <strong>Restarting Backend Service...</strong>
                    <small>{{ restartStatusMsg() || msgs.DB_RESTART_PROGRESS }}</small>
                  </div>
                </div>
              }
            </div>

            <div class="db-modal-foot">
              @if (restarting() && m.kind === 'RESTART') {
                <span class="muted" style="font-size:.8rem">Auto-detecting server reconnect...</span>
              } @else {
                <button type="button" class="btn btn-outline" (click)="closeModal()">Cancel</button>
                <button
                  type="button"
                  class="btn"
                  [class.btn-coral]="m.tone === 'danger'"
                  [class.btn-primary]="m.tone !== 'danger'"
                  (click)="executeModalAction()"
                >
                  {{ m.confirmLabel }}
                </button>
              }
            </div>
          </div>
        </div>
      }
    }
  `,
  styles: [`
    .stat-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 12px; }
    .stat-card { display: flex; flex-direction: column; gap: 6px; padding: 14px 16px; }
    .stat-card strong { font-size: 1.45rem; color: var(--indigo); line-height: 1.1; }
    .stat-card small { width: fit-content; }
    .two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 16px; }
    .panel { display: flex; flex-direction: column; gap: 14px; }
    .panel-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .panel-head h3 { margin: 0 0 4px; font-size: 1.05rem; }
    .panel-head p { margin: 0; font-size: 0.82rem; }
    .format-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(105px, 1fr)); gap: 6px; }
    .format-pill {
      display: flex; flex-direction: column; align-items: center; gap: 2px;
      padding: 8px 6px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--surface-alt); color: var(--text); cursor: pointer; font-size: 0.78rem;
    }
    .format-pill small { color: var(--muted); font-size: 0.68rem; }
    .format-pill.active { border-color: var(--indigo-mid); background: var(--indigo-mid); color: #fff; }
    .format-pill.active small { color: #E0E7FF; }
    .sql-opts-box { padding: 10px 12px; border: 1px solid var(--border); border-radius: 8px; background: var(--surface-alt); }
    .sql-opts-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 6px; }
    .opt-check { display: flex; gap: 6px; align-items: center; margin: 0; font-size: 0.78rem; font-weight: 500; cursor: pointer; }
    .schema-select-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(125px, 1fr)); gap: 8px; }
    .schema-chip {
      display: flex; align-items: center; gap: 8px; padding: 9px 10px; border: 1px solid var(--border);
      border-radius: 8px; background: var(--surface-alt); color: var(--text); cursor: pointer; margin: 0;
    }
    .schema-chip.checked { border-color: var(--indigo-mid); background: var(--soft-indigo-bg); color: var(--soft-indigo-text); }
    .schema-chip div { display: flex; flex-direction: column; line-height: 1.2; }
    .schema-chip small { font-size: 0.72rem; }
    .restricted-box { padding: 14px; border: 1px dashed var(--border); border-radius: 8px; background: var(--surface-alt); color: var(--text); }
    .restricted-box p { margin: 4px 0 0; font-size: 0.83rem; }
    .upload-box { padding: 14px; border: 1px dashed var(--indigo-mid); border-radius: 10px; background: var(--surface-alt); color: var(--text); }
    .preview-box { border: 1px solid var(--border); border-radius: 10px; padding: 14px; background: var(--surface); color: var(--text); }
    .meta-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px; font-size: 0.82rem; }
    .warn-box {
      margin-top: 10px; padding: 10px 12px; border-radius: 8px; background: var(--soft-amber-bg);
      border: 1px solid var(--soft-amber-border); color: var(--soft-amber-text); font-size: 0.8rem; display: flex; flex-direction: column; gap: 4px;
    }
    .mode-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 8px; }
    .mode-card {
      display: flex; gap: 8px; align-items: flex-start; padding: 10px; border: 1px solid var(--border);
      border-radius: 8px; background: var(--surface-alt); color: var(--text); cursor: pointer; margin: 0;
    }
    .mode-card.active { border-color: var(--indigo-mid); background: var(--soft-indigo-bg); color: var(--soft-indigo-text); }
    .mode-card.danger.active { border-color: #DC2626; background: var(--soft-red-bg); color: var(--soft-red-text); }
    .mode-card div { display: flex; flex-direction: column; gap: 2px; font-size: 0.8rem; }
    .mode-card small { font-size: 0.72rem; line-height: 1.25; }

    .db-modal-backdrop {
      position: fixed; inset: 0; z-index: 120; background: rgba(15, 23, 42, 0.58);
      backdrop-filter: blur(4px); display: flex; align-items: center; justify-content: center;
      padding: 16px; animation: dbFadeIn 0.16s ease-out;
    }
    .db-modal-card {
      width: 100%; max-width: 480px; background: var(--surface); color: var(--text); border-radius: 16px;
      box-shadow: 0 24px 60px rgba(15, 23, 42, 0.35); overflow: hidden;
      border: 1px solid var(--border); animation: dbPopIn 0.18s ease-out;
    }
    .db-modal-head {
      display: flex; align-items: flex-start; gap: 12px; padding: 18px 20px;
      background: var(--surface-alt); border-bottom: 1px solid var(--border);
    }
    .db-modal-head.danger { background: var(--soft-red-bg); }
    .db-modal-head.info { background: var(--soft-indigo-bg); }
    .db-modal-head h3 { margin: 0 0 2px; font-size: 1.06rem; color: var(--text); }
    .db-modal-head p { margin: 0; font-size: 0.82rem; color: var(--muted); line-height: 1.35; }
    .db-modal-icon {
      width: 40px; height: 40px; border-radius: 11px; flex-shrink: 0;
      display: flex; align-items: center; justify-content: center; font-size: 1.2rem;
      background: var(--surface); border: 1px solid var(--border); box-shadow: 0 2px 6px rgba(15, 23, 42, 0.08);
    }
    .db-modal-head.danger .db-modal-icon { border-color: var(--soft-red-border); }
    .db-modal-head.info .db-modal-icon { border-color: var(--soft-indigo-border); }
    .db-modal-close {
      background: transparent; border: 0; color: var(--muted); cursor: pointer;
      width: 30px; height: 30px; border-radius: 8px; font-size: 0.95rem; flex-shrink: 0;
    }
    .db-modal-close:hover { background: rgba(148, 163, 184, 0.16); color: var(--text); }
    .db-modal-body { padding: 16px 20px; display: flex; flex-direction: column; gap: 12px; }
    .db-modal-meta {
      display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 8px;
      background: var(--surface-alt); border: 1px solid var(--border); border-radius: 10px; padding: 10px 12px;
    }
    .db-meta-item { display: flex; flex-direction: column; gap: 2px; }
    .db-meta-item span { font-size: 0.7rem; color: var(--muted); text-transform: uppercase; letter-spacing: 0.04em; font-weight: 700; }
    .db-meta-item strong { font-size: 0.85rem; color: var(--text); word-break: break-word; }
    .db-modal-list { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 6px; font-size: 0.84rem; color: var(--text); }
    .db-modal-warning {
      display: flex; gap: 8px; align-items: flex-start; padding: 10px 12px;
      border-radius: 10px; background: var(--soft-amber-bg); border: 1px solid var(--soft-amber-border);
      color: var(--soft-amber-text); font-size: 0.8rem; line-height: 1.35;
    }
    .db-progress-box {
      display: flex; gap: 12px; align-items: center; padding: 12px 14px;
      border-radius: 10px; background: var(--soft-indigo-bg); border: 1px solid var(--soft-indigo-border); color: var(--soft-indigo-text);
    }
    .db-progress-box div { display: flex; flex-direction: column; gap: 2px; }
    .db-progress-box strong { font-size: 0.86rem; }
    .db-progress-box small { font-size: 0.78rem; color: var(--soft-indigo-text); opacity: 0.9; }
    .db-modal-foot {
      padding: 14px 20px; background: var(--surface-alt); border-top: 1px solid var(--border);
      display: flex; justify-content: flex-end; align-items: center; gap: 10px;
    }
    .db-spinner {
      width: 18px; height: 18px; border-radius: 50%; border: 2.5px solid #C7D2FE;
      border-top-color: var(--indigo-mid); animation: dbSpin 0.75s linear infinite; display: inline-block;
    }
    .db-spinner.dark { width: 20px; height: 20px; flex-shrink: 0; }
    @keyframes dbSpin { to { transform: rotate(360deg); } }
    @keyframes dbFadeIn { from { opacity: 0; } to { opacity: 1; } }
    @keyframes dbPopIn { from { opacity: 0; transform: translateY(8px) scale(0.97); } to { opacity: 1; transform: translateY(0) scale(1); } }
  `]
})
export class DatabaseBackupComponent implements OnInit, OnDestroy {
  api = inject(AdminApiService);
  msgs = ADMIN_CONSTANTS.MESSAGES;
  coreSchemas = [...ADMIN_CONSTANTS.DB_BACKUP.CORE_SCHEMAS];
  importAccept = ADMIN_CONSTANTS.DB_BACKUP.IMPORT_ACCEPT;

  exportFormats = [...ADMIN_CONSTANTS.DB_BACKUP.EXPORT_FORMATS];

  exportFormat = signal<ExportFormat>(ADMIN_CONSTANTS.DEFAULTS.EXPORT_FORMAT);
  sqlOpts = { ...ADMIN_CONSTANTS.DB_BACKUP.DEFAULT_SQL_OPTIONS };

  summary = signal<BackupSummary | null>(null);
  loading = signal(false);
  exporting = signal(false);
  previewing = signal(false);
  importing = signal(false);
  restarting = signal(false);
  restartStatusMsg = signal('');
  errorMsg = signal('');
  successMsg = signal('');
  private restartPollTimer: any;

  exportSchemas = signal<string[]>([...ADMIN_CONSTANTS.DB_BACKUP.CORE_SCHEMAS]);
  selectedFile = signal<File | null>(null);
  preview = signal<any | null>(null);
  importSchemas = signal<string[]>([]);
  importMode: 'REPLACE' | 'MERGE' = ADMIN_CONSTANTS.DEFAULTS.IMPORT_MODE;
  importResult = signal<any | null>(null);

  history = signal<any[]>([]);
  historyTotal = signal(0);
  historyLimit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  historyOffset = signal(0);
  historyType = 'ALL';

  confirmModal = signal<{
    kind: 'RESTART' | 'IMPORT';
    tone: 'danger' | 'info';
    icon: string;
    title: string;
    subtitle: string;
    confirmLabel: string;
    meta: { label: string; value: string }[];
    highlights: string[];
    warning?: string;
  } | null>(null);

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && this.confirmModal() && !this.restarting() && !this.importing()) {
      this.closeModal();
    }
  };

  ngOnInit() {
    if (this.api.hasPage('DB_BACKUP')) {
      this.loadSummary();
      this.loadHistory();
    }
    if (typeof window !== 'undefined') {
      window.addEventListener('keydown', this.onKeyDown);
    }
  }

  ngOnDestroy() {
    if (this.restartPollTimer) clearTimeout(this.restartPollTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this.onKeyDown);
    }
  }

  closeModal() {
    if (this.restarting() || this.importing()) return;
    this.confirmModal.set(null);
  }

  executeModalAction() {
    const m = this.confirmModal();
    if (!m) return;
    if (m.kind === 'RESTART') {
      this.startRestartBackend();
    } else if (m.kind === 'IMPORT') {
      this.confirmModal.set(null);
      this.executeImport();
    }
  }

  availableSchemas(): string[] {
    const fromSummary = this.summary()?.schemas.map(s => s.schema);
    return fromSummary && fromSummary.length > 0 ? fromSummary : this.coreSchemas;
  }

  activeFormatExt(): string {
    return this.exportFormats.find(f => f.code === this.exportFormat())?.ext || '.sql';
  }

  activeFormatDesc(): string {
    return this.exportFormats.find(f => f.code === this.exportFormat())?.desc || '';
  }

  objectEntries(obj: Record<string, any> | null | undefined): [string, any][] {
    return obj ? Object.entries(obj) : [];
  }

  canExport(): boolean {
    const s = this.summary();
    return s ? s.canExport : this.api.hasAction('EXPORT_DATABASE');
  }

  canImport(): boolean {
    const s = this.summary();
    return s ? s.canImport : this.api.hasAction('IMPORT_DATABASE');
  }

  canRestart(): boolean {
    const s = this.summary();
    return s ? s.canRestart : this.api.hasAction('RESTART_BACKEND');
  }

  loadSummary() {
    this.loading.set(true);
    this.api.databaseSummary().subscribe({
      next: res => {
        this.summary.set(res);
        this.loading.set(false);
      },
      error: err => {
        this.loading.set(false);
        this.errorMsg.set(err?.error?.message || this.msgs.DB_SUMMARY_ERROR);
      }
    });
  }

  loadHistory() {
    this.api.databaseHistoryPage(this.historyLimit(), this.historyOffset(), this.historyType).subscribe({
      next: res => {
        this.history.set(res.items || []);
        this.historyTotal.set(res.total || 0);
      },
      error: () => {}
    });
  }

  onHistoryFilterChange() {
    this.historyOffset.set(0);
    this.loadHistory();
  }

  onHistoryPage(e: PageEvent) {
    this.historyLimit.set(e.limit);
    this.historyOffset.set(e.offset);
    this.loadHistory();
  }

  schemaRowCount(name: string): number {
    return this.summary()?.schemas.find(s => s.schema === name)?.rowCount ?? 0;
  }

  toggleExportSchema(sc: string) {
    const set = new Set(this.exportSchemas());
    if (set.has(sc)) set.delete(sc); else set.add(sc);
    this.exportSchemas.set(this.availableSchemas().filter(s => set.has(s)));
  }

  selectCoreSchemas() {
    this.exportSchemas.set(this.availableSchemas().filter(s => this.coreSchemas.includes(s)));
  }

  selectAllExport() {
    this.exportSchemas.set([...this.availableSchemas()]);
  }

  runExport() {
    this.errorMsg.set('');
    this.successMsg.set('');
    this.exporting.set(true);
    const fmt = this.exportFormat();
    const schemas = this.exportSchemas();
    const opts = fmt === 'SQL' ? { ...this.sqlOpts } : undefined;
    this.api.exportDatabase(schemas, fmt, opts).subscribe({
      next: resp => {
        this.exporting.set(false);
        const blob = resp.body;
        if (!blob) {
          this.errorMsg.set(this.msgs.DB_EXPORT_EMPTY);
          return;
        }
        const cd = resp.headers.get('Content-Disposition') || '';
        const match = /filename="?([^";]+)"?/i.exec(cd);
        const ext = this.activeFormatExt();
        const filename = match?.[1] || `${ADMIN_CONSTANTS.DEFAULTS.BACKUP_FILE_PREFIX}${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}${ext}`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        URL.revokeObjectURL(url);
        this.successMsg.set(`Backup downloaded (${fmt}): ${filename}`);
        this.loadHistory();
      },
      error: err => {
        this.exporting.set(false);
        this.readBlobError(err, this.msgs.DB_EXPORT_ERROR);
      }
    });
  }

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] || null;
    this.errorMsg.set('');
    this.successMsg.set('');
    this.preview.set(null);
    this.importResult.set(null);
    this.selectedFile.set(file);
    if (!file) return;

    this.previewing.set(true);
    this.api.previewDatabaseImport(file).subscribe({
      next: res => {
        this.previewing.set(false);
        this.preview.set(res);
        if (res.fileFormat !== 'SQL') {
          const available = (res.schemas || []).map((s: any) => s.schema);
          this.importSchemas.set(available);
        } else {
          this.importSchemas.set([]);
        }
      },
      error: err => {
        this.previewing.set(false);
        this.selectedFile.set(null);
        this.errorMsg.set(err?.error?.message || this.msgs.DB_BACKUP_INVALID);
      }
    });
  }

  toggleImportSchema(sc: string) {
    const set = new Set(this.importSchemas());
    if (set.has(sc)) set.delete(sc); else set.add(sc);
    const all = (this.preview()?.schemas || []).map((s: any) => s.schema);
    this.importSchemas.set(all.filter((s: string) => set.has(s)));
  }

  clearSelection() {
    this.selectedFile.set(null);
    this.preview.set(null);
    this.importSchemas.set([]);
    const input = document.getElementById('backupFileInput') as HTMLInputElement | null;
    if (input) input.value = '';
  }

  runImport() {
    const file = this.selectedFile();
    const p = this.preview();
    if (!file || !p) return;

    const isSql = p.fileFormat === 'SQL';
    const schemas = this.importSchemas();
    if (!isSql && schemas.length === 0) return;

    if (isSql) {
      this.confirmModal.set({
        kind: 'IMPORT',
        tone: 'danger',
        icon: '🗄️',
        title: this.msgs.DB_SQL_MODAL.TITLE,
        subtitle: this.msgs.DB_SQL_MODAL.SUBTITLE,
        confirmLabel: this.msgs.DB_SQL_MODAL.CONFIRM_LABEL,
        meta: [
          { label: 'File', value: file.name },
          { label: 'Statements', value: String(p.totalStatements) },
          { label: 'Tables', value: String(p.matchedTables) },
          { label: 'Size', value: this.formatBytes(p.fileSizeBytes) }
        ],
        highlights: [...this.msgs.DB_SQL_MODAL.HIGHLIGHTS],
        warning: this.msgs.DB_SQL_MODAL.WARNING
      });
    } else if (this.importMode === 'REPLACE') {
      this.confirmModal.set({
        kind: 'IMPORT',
        tone: 'danger',
        icon: '⚠️',
        title: this.msgs.DB_REPLACE_MODAL.TITLE,
        subtitle: this.msgs.DB_REPLACE_MODAL.SUBTITLE,
        confirmLabel: this.msgs.DB_REPLACE_MODAL.CONFIRM_LABEL,
        meta: [
          { label: 'File', value: file.name },
          { label: 'Format', value: p.fileFormat },
          { label: 'Schemas', value: schemas.join(', ') },
          { label: 'Rows', value: String(p.totalRows) }
        ],
        highlights: [...this.msgs.DB_REPLACE_MODAL.HIGHLIGHTS],
        warning: this.msgs.DB_REPLACE_MODAL.WARNING
      });
    } else {
      this.confirmModal.set({
        kind: 'IMPORT',
        tone: 'info',
        icon: '⬆️',
        title: `Merge ${p.fileFormat} Into Database?`,
        subtitle: this.msgs.DB_MERGE_MODAL.SUBTITLE,
        confirmLabel: `Merge ${p.fileFormat}`,
        meta: [
          { label: 'File', value: file.name },
          { label: 'Format', value: p.fileFormat },
          { label: 'Schemas', value: schemas.join(', ') },
          { label: 'Rows', value: String(p.totalRows) }
        ],
        highlights: [...this.msgs.DB_MERGE_MODAL.HIGHLIGHTS]
      });
    }
  }

  private executeImport() {
    const file = this.selectedFile();
    const p = this.preview();
    if (!file || !p) return;

    const isSql = p.fileFormat === 'SQL';
    const schemas = this.importSchemas();
    if (!isSql && schemas.length === 0) return;

    this.errorMsg.set('');
    this.successMsg.set('');
    this.importing.set(true);
    this.api.importDatabase(file, this.importMode, isSql ? undefined : schemas).subscribe({
      next: res => {
        this.importing.set(false);
        this.importResult.set(res);
        this.successMsg.set(
          isSql
            ? `SQL restored: ${res.statementsExecuted} statements across ${res.tablesImported} tables (${res.totalRows} inserts) in ${res.durationMs}ms.`
            : `Imported ${res.totalRows} rows across ${res.tablesImported} tables (${res.fileFormat}/${res.mode}) in ${res.durationMs}ms.`
        );
        this.loadSummary();
        this.loadHistory();
      },
      error: err => {
        this.importing.set(false);
        this.errorMsg.set(err?.error?.message || this.msgs.DB_IMPORT_ERROR);
        this.loadHistory();
      }
    });
  }

  confirmRestartBackend() {
    if (this.restarting()) return;
    const s = this.summary();
    this.confirmModal.set({
      kind: 'RESTART',
      tone: 'danger',
      icon: '🔄',
      title: this.msgs.DB_RESTART_MODAL.TITLE,
      subtitle: this.msgs.DB_RESTART_MODAL.SUBTITLE,
      confirmLabel: this.msgs.DB_RESTART_MODAL.CONFIRM_LABEL,
      meta: [
        { label: 'Database', value: s ? `${s.mode} DB` : '—' },
        { label: 'Uptime', value: s ? this.formatUptime(s.uptimeSeconds || 0) : '—' },
        { label: 'Restarts', value: String(s?.restartCount ?? 0) },
        { label: 'Started', value: s?.startedAt ? this.formatTime(s.startedAt) : '—' }
      ],
      highlights: [...this.msgs.DB_RESTART_MODAL.HIGHLIGHTS],
      warning: this.msgs.DB_RESTART_MODAL.WARNING
    });
  }

  private startRestartBackend() {
    this.errorMsg.set('');
    this.successMsg.set('');
    this.restarting.set(true);
    this.restartStatusMsg.set(this.msgs.DB_RESTART_SCHEDULING);
    const previousStartedAt = this.summary()?.startedAt || '';

    this.api.restartBackend().subscribe({
      next: res => {
        const baseline = res?.previousStartedAt || previousStartedAt;
        this.restartStatusMsg.set(this.msgs.DB_RESTART_WAITING);
        this.pollUntilRestarted(baseline, 0);
      },
      error: err => {
        this.restarting.set(false);
        this.restartStatusMsg.set('');
        this.confirmModal.set(null);
        this.errorMsg.set(err?.error?.message || this.msgs.DB_RESTART_ERROR);
      }
    });
  }

  private pollUntilRestarted(previousStartedAt: string, attempt: number) {
    const maxAttempts = ADMIN_CONSTANTS.TIMING.RESTART_MAX_ATTEMPTS;
    if (attempt > maxAttempts) {
      this.restarting.set(false);
      this.restartStatusMsg.set('');
      this.confirmModal.set(null);
      this.errorMsg.set(this.msgs.DB_RESTART_TIMEOUT);
      return;
    }
    const delayMs = attempt === 0
      ? ADMIN_CONSTANTS.TIMING.RESTART_INITIAL_DELAY_MS
      : ADMIN_CONSTANTS.TIMING.RESTART_POLL_INTERVAL_MS;
    this.restartPollTimer = setTimeout(() => {
      this.api.keepAlive().subscribe({
        next: status => {
          const newStartedAt = status?.startedAt || '';
          const changed = newStartedAt && previousStartedAt && newStartedAt !== previousStartedAt;
          const upAndNotRestarting = status?.status === 'UP' && !status?.restarting;
          if ((changed && upAndNotRestarting) || (!previousStartedAt && attempt >= 2 && upAndNotRestarting)) {
            this.restarting.set(false);
            this.restartStatusMsg.set('');
            this.confirmModal.set(null);
            this.successMsg.set(`Backend service restarted and is back online (restart #${status?.restartCount ?? 1}).`);
            this.loadSummary();
            this.loadHistory();
          } else {
            this.restartStatusMsg.set(`Waiting for backend restart to finish... (check ${attempt + 1}/${maxAttempts})`);
            this.pollUntilRestarted(previousStartedAt, attempt + 1);
          }
        },
        error: () => {
          this.restartStatusMsg.set(`Backend is restarting... (check ${attempt + 1}/${maxAttempts})`);
          this.pollUntilRestarted(previousStartedAt, attempt + 1);
        }
      });
    }, delayMs);
  }

  formatUptime(seconds: number): string {
    const s = Math.max(0, Math.floor(seconds || 0));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    const rem = s % 60;
    if (h > 0) return `${h}h ${m}m ${rem}s`;
    if (m > 0) return `${m}m ${rem}s`;
    return `${rem}s`;
  }

  formatTime(iso: string): string {
    return iso ? iso.replace('T', ' ').slice(0, 19) : '';
  }

  formatBytes(bytes: number): string {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  private readBlobError(err: any, fallback: string) {
    if (err?.error instanceof Blob) {
      err.error.text().then((txt: string) => {
        try {
          const parsed = JSON.parse(txt);
          this.errorMsg.set(parsed?.message || fallback);
        } catch {
          this.errorMsg.set(txt || fallback);
        }
      });
    } else {
      this.errorMsg.set(err?.error?.message || fallback);
    }
  }
}
