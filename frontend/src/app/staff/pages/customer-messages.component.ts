import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-customer-messages',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Messages &amp; Alerts</h2>
        <p class="muted">Customer booking alerts, multi-channel gateway setup &amp; full Email / SMS / WhatsApp dispatch logs</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        @if (api.isAdminOrSuper()) {
          <button type="button" class="btn btn-outline btn-sm" (click)="showConfig.set(!showConfig())">
            ⚙️ {{ showConfig() ? 'Hide Gateway' : 'Gateway Setup' }}
          </button>
        }
        <button type="button" class="btn btn-outline btn-sm" (click)="refreshActiveTab()">↻ Refresh</button>
      </div>
    </div>

    <!-- Compact Daily Email Quota Bar -->
    <div class="quota-card"
         [class.quota-warn]="logSummary()['emailQuotaStatus'] === 'NEAR_LIMIT'"
         [class.quota-limit]="logSummary()['emailQuotaStatus'] === 'LIMIT_REACHED'">
      <div class="quota-head">
        <span>
          <strong>Daily Email Quota:</strong>
          <b>{{ logSummary()['emailSentToday'] ?? 0 }}</b> / {{ logSummary()['dailyEmailLimit'] ?? 0 }} sent
          @if ((logSummary()['dailyEmailLimit'] ?? 0) > 0) {
            · <b>{{ logSummary()['emailRemainingToday'] ?? 0 }}</b> remaining
          }
        </span>
        <div class="quota-badges">
          <span class="pill" [class]="quotaPill()">{{ logSummary()['emailUsagePercent'] ?? 0 }}% Used</span>
          @if ((logSummary()['emailFailedToday'] ?? 0) > 0) {
            <span class="pill pill-red">Failed: {{ logSummary()['emailFailedToday'] }}</span>
          }
          @if ((logSummary()['smsSentToday'] ?? 0) > 0) {
            <span class="pill pill-green">SMS: {{ logSummary()['smsSentToday'] }}</span>
          }
          @if ((logSummary()['whatsappSentToday'] ?? 0) > 0) {
            <span class="pill pill-green">WA: {{ logSummary()['whatsappSentToday'] }}</span>
          }
        </div>
      </div>
      <div class="quota-track">
        <div class="quota-fill"
             [class.fill-warn]="logSummary()['emailQuotaStatus'] === 'NEAR_LIMIT'"
             [class.fill-limit]="logSummary()['emailQuotaStatus'] === 'LIMIT_REACHED'"
             [style.width.%]="logSummary()['emailUsagePercent'] ?? 0"></div>
      </div>
      @if (logSummary()['emailQuotaStatus'] === 'LIMIT_REACHED') {
        <div class="quota-msg limit">🚨 {{ msgs.EMAIL_QUOTA_REACHED }}</div>
      } @else if (logSummary()['emailQuotaStatus'] === 'NEAR_LIMIT') {
        <div class="quota-msg warn">⚠️ {{ msgs.EMAIL_QUOTA_NEAR_LIMIT }}</div>
      }
    </div>

    <div class="tab-bar">
      <button type="button" class="tab-btn" [class.active]="activeTab() === 'alerts'" (click)="switchTab('alerts')">
        Customer Alerts ({{ summary()['totalAll'] ?? total() }})
      </button>
      <button type="button" class="tab-btn" [class.active]="activeTab() === 'logs'" (click)="switchTab('logs')">
        Dispatch Logs ({{ logSummary()['totalAll'] ?? logTotal() }})
      </button>
      <button type="button" class="tab-btn" [class.active]="activeTab() === 'templates'" (click)="switchTab('templates')">
        Templates ({{ templates().length }})
      </button>
    </div>

    <!-- Collapsible Gateway Setup (Collapsed by default for clean view) -->
    @if (api.isAdminOrSuper() && showConfig()) {
      <div class="card config-card">
        <div class="cfg-head">
          <h3 style="margin:0;color:var(--indigo);font-size:1rem">Business Auto-Sender Gateway</h3>
          <label class="toggle-inline">
            <input type="checkbox" [(ngModel)]="cfg.autoSendEnabled" />
            <span>Auto-Send Enabled</span>
          </label>
        </div>

        <div class="cfg-grid">
          <div>
            <label>Business Phone (with country code)</label>
            <input [(ngModel)]="cfg.businessPhone" placeholder="916353176471" />
          </div>
          <div>
            <label>Sender Display Name</label>
            <input [(ngModel)]="cfg.businessLabel" placeholder="Aarogyam Diagnostic Centre" />
          </div>
        </div>

        <div class="cfg-split">
          <div class="gw-box">
            <h4>💬 WhatsApp</h4>
            <select [(ngModel)]="cfg.whatsappProvider" style="margin-bottom:10px">
              @for (p of api.lookupList('WA_PROVIDER'); track p.id) {
                <option [value]="p.optionCode" [selected]="p.optionCode === cfg.whatsappProvider">{{ p.optionLabel }}</option>
              }
            </select>
            @if (cfg.whatsappProvider === 'BREVO_WHATSAPP') {
              <div class="cfg-grid">
                <div>
                  <label>Sender Number (blank = Business Phone)</label>
                  <input [(ngModel)]="cfg.whatsappPhoneNumberId" placeholder="916353176471" />
                </div>
                <div>
                  <label>Template ID (optional)</label>
                  <input [(ngModel)]="cfg.whatsappTemplateName" placeholder="e.g. 12" />
                </div>
              </div>
              <div class="env-key-note">✓ Automatically uses <code>BREVO_API_KEY</code> from server environment (same key as Email).</div>
              <small class="muted" style="display:block;margin-top:4px">Requires a connected WhatsApp Business Account &amp; approved template inside Brevo.</small>
            } @else if (cfg.whatsappProvider === 'META_CLOUD_API') {
              <div class="cfg-grid">
                <div>
                  <label>Phone Number ID</label>
                  <input [(ngModel)]="cfg.whatsappPhoneNumberId" placeholder="4829104729183" />
                </div>
                <div>
                  <label>
                    Access Token {{ cfg.hasWhatsappToken ? '(Saved)' : '' }}
                    @if (cfg.hasWhatsappToken) {
                      <button type="button" class="btn-link" style="margin-left:6px;color:#DC2626" (click)="clearSavedToken('WHATSAPP')">Clear</button>
                    }
                  </label>
                  <input [(ngModel)]="cfg.whatsappApiToken" type="password" autocomplete="new-password" placeholder="EAAG..." />
                </div>
                <div>
                  <label>Template Name (optional)</label>
                  <input [(ngModel)]="cfg.whatsappTemplateName" placeholder="booking_status_update" />
                </div>
                <div>
                  <label>Language</label>
                  <input [(ngModel)]="cfg.whatsappTemplateLang" placeholder="en" />
                </div>
              </div>
            } @else if (cfg.whatsappProvider === 'CUSTOM_WEBHOOK') {
              <div class="cfg-grid">
                <div>
                  <label>Webhook URL</label>
                  <input [(ngModel)]="cfg.whatsappWebhookUrl" placeholder="https://..." />
                </div>
                <div>
                  <label>
                    Bearer Token {{ cfg.hasWhatsappToken ? '(Saved)' : '' }}
                    @if (cfg.hasWhatsappToken) {
                      <button type="button" class="btn-link" style="margin-left:6px;color:#DC2626" (click)="clearSavedToken('WHATSAPP')">Clear</button>
                    }
                  </label>
                  <input [(ngModel)]="cfg.whatsappApiToken" type="password" autocomplete="new-password" placeholder="Optional" />
                </div>
              </div>
            }
          </div>

          <div class="gw-box">
            <h4>📱 SMS</h4>
            <select [(ngModel)]="cfg.smsProvider" style="margin-bottom:10px">
              @for (p of api.lookupList('SMS_PROVIDER'); track p.id) {
                <option [value]="p.optionCode" [selected]="p.optionCode === cfg.smsProvider">{{ p.optionLabel }}</option>
              }
            </select>
            @if (cfg.smsProvider === 'BREVO_SMS') {
              <div class="cfg-grid">
                <div>
                  <label>Sender Name (max 11 chars)</label>
                  <input [(ngModel)]="cfg.smsSenderId" maxlength="11" placeholder="Aarogyam" />
                </div>
              </div>
              <div class="env-key-note">✓ Automatically uses <code>BREVO_API_KEY</code> from server environment (same key as Email).</div>
              <small class="muted" style="display:block;margin-top:4px">Brevo SMS requires SMS account activation + credits (or use Fast2SMS / Android SIM Gateway for India).</small>
            } @else if (cfg.smsProvider === 'ANDROID_SMS_GATEWAY') {
              <div class="cfg-grid">
                <div>
                  <label>Gateway URL</label>
                  <input [(ngModel)]="cfg.smsGatewayUrl" placeholder="https://api.sms-gate.app/..." />
                </div>
                <div>
                  <label>
                    Credentials {{ cfg.hasSmsToken ? '(Saved)' : '' }}
                    @if (cfg.hasSmsToken) {
                      <button type="button" class="btn-link" style="margin-left:6px;color:#DC2626" (click)="clearSavedToken('SMS')">Clear</button>
                    }
                  </label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" autocomplete="new-password" placeholder="user:password" />
                </div>
              </div>
            } @else if (cfg.smsProvider === 'FAST2SMS') {
              <div class="cfg-grid">
                <div>
                  <label>
                    Fast2SMS API Key {{ cfg.hasSmsToken ? '(Saved)' : '' }}
                    @if (cfg.hasSmsToken) {
                      <button type="button" class="btn-link" style="margin-left:6px;color:#DC2626" (click)="clearSavedToken('SMS')">Clear</button>
                    }
                  </label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" autocomplete="new-password" placeholder="API key" />
                </div>
                <div>
                  <label>Sender ID (optional)</label>
                  <input [(ngModel)]="cfg.smsSenderId" placeholder="AAROGY" />
                </div>
              </div>
            } @else if (cfg.smsProvider === 'CUSTOM_WEBHOOK') {
              <div class="cfg-grid">
                <div>
                  <label>Webhook URL</label>
                  <input [(ngModel)]="cfg.smsGatewayUrl" placeholder="https://..." />
                </div>
                <div>
                  <label>
                    Bearer Token {{ cfg.hasSmsToken ? '(Saved)' : '' }}
                    @if (cfg.hasSmsToken) {
                      <button type="button" class="btn-link" style="margin-left:6px;color:#DC2626" (click)="clearSavedToken('SMS')">Clear</button>
                    }
                  </label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" autocomplete="new-password" placeholder="Optional" />
                </div>
              </div>
            }
          </div>
        </div>

        <div class="cfg-actions">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-primary btn-sm" (click)="saveConfig()" [disabled]="savingCfg()">
              {{ savingCfg() ? 'Saving...' : 'Save Config' }}
            </button>
            @if (cfgMsg()) { <span class="pill pill-green">{{ cfgMsg() }}</span> }
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input [(ngModel)]="testPhone" placeholder="Test mobile..." style="width:140px" />
            <input [(ngModel)]="testEmail" type="email" placeholder="Test email..." style="width:185px" />
            <button type="button" class="btn btn-outline btn-sm" (click)="runTestSend()" [disabled]="testing()">
              {{ testing() ? 'Sending...' : '⚡ Test' }}
            </button>
          </div>
        </div>

        @if (testResult()) {
          <div class="test-result">
            @if (testResult()!.email) {
              <div>Email ({{ testResult()!.email?.provider }}): <b>{{ testResult()!.email?.state }}</b> — <small>{{ testResult()!.email?.detail }}</small></div>
            }
            <div>WhatsApp ({{ testResult()!.whatsapp?.provider }}): <b>{{ testResult()!.whatsapp?.state }}</b> — <small>{{ testResult()!.whatsapp?.detail }}</small></div>
            <div>SMS ({{ testResult()!.sms?.provider }}): <b>{{ testResult()!.sms?.state }}</b> — <small>{{ testResult()!.sms?.detail }}</small></div>
          </div>
        }
      </div>
    }

    <!-- TAB 1: CUSTOMER ALERTS -->
    @if (activeTab() === 'alerts') {
      <div class="toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select [(ngModel)]="filterChannel" (ngModelChange)="onFilterChange()" style="width:auto">
            <option value="ALL">All Messages</option>
            <option value="WA_NOT_SENT">WhatsApp Pending</option>
            <option value="WA_SENT">WhatsApp Sent</option>
            <option value="SMS_NOT_SENT">SMS Pending</option>
            <option value="SMS_SENT">SMS Sent</option>
            <option value="UNREAD">Unread</option>
            <option value="READ">Read</option>
          </select>
          <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Search patient, phone, #booking..." style="width:240px" />
        </div>
        <div class="mini-stats">
          <span class="pill pill-green">WA Sent: {{ summary()['waSent'] ?? 0 }}</span>
          <span class="pill pill-green">SMS Sent: {{ summary()['smsSent'] ?? 0 }}</span>
          <span class="pill pill-blue">Read: {{ summary()['readCount'] ?? 0 }}</span>
        </div>
      </div>

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th># / Booking</th>
              <th>Customer</th>
              <th>Message</th>
              <th>WhatsApp</th>
              <th>SMS</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (n of list(); track n.id) {
              <tr>
                <td style="white-space:nowrap">
                  <b>#{{ n.id }}</b><br>
                  <small class="muted">Bkg #{{ n.bookingId }}</small>
                </td>
                <td style="white-space:nowrap">
                  <strong>{{ n.patientName }}</strong><br>
                  <small class="muted">{{ n.phone }}</small>
                </td>
                <td style="max-width:380px">
                  <div style="display:flex;gap:6px;align-items:center;margin-bottom:4px;flex-wrap:wrap">
                    <span class="pill pill-blue">{{ n.status }}</span>
                    <span class="pill" [class.pill-green]="n.read" [class.pill-gray]="!n.read">
                      {{ n.read ? 'Read' : 'Unread' }}
                    </span>
                    <small class="muted">{{ formatTime(n.createdAt) }}</small>
                  </div>
                  <small class="preview-clamp">{{ n.message }}</small>
                </td>
                <td style="white-space:nowrap">
                  @if (n.whatsappSent) {
                    <span class="pill pill-green">Sent</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'WHATSAPP', false)">Reset</button>
                  } @else if (n.whatsappDeliveryState === 'FAILED') {
                    <span class="pill pill-red" [title]="n.whatsappError || ''">Failed</span>
                  } @else if (n.whatsappDeliveryState === 'NOT_CONFIGURED') {
                    <span class="pill pill-amber">Setup</span>
                  } @else {
                    <span class="pill pill-gray">Pending</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'WHATSAPP', true)">Mark sent</button>
                  }
                </td>
                <td style="white-space:nowrap">
                  @if (n.smsSent) {
                    <span class="pill pill-green">Sent</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'SMS', false)">Reset</button>
                  } @else if (n.smsDeliveryState === 'FAILED') {
                    <span class="pill pill-red" [title]="n.smsError || ''">Failed</span>
                  } @else if (n.smsDeliveryState === 'NOT_CONFIGURED') {
                    <span class="pill pill-gray">Setup</span>
                  } @else {
                    <span class="pill pill-gray">Pending</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'SMS', true)">Mark sent</button>
                  }
                </td>
                <td style="white-space:nowrap">
                  <div class="row-actions">
                    <button type="button" class="btn btn-primary btn-sm" (click)="retryAuto(n)" title="Auto-send via configured channels">⚡ Send</button>
                    <a [href]="api.whatsappCustomerUrl(n)" target="_blank" rel="noopener"
                       (click)="toggleChannel(n, 'WHATSAPP', true)" class="btn btn-outline btn-sm" title="Send via WhatsApp">💬</a>
                    <a [href]="api.smsCustomerUrl(n)"
                       (click)="toggleChannel(n, 'SMS', true)" class="btn btn-outline btn-sm" title="Send via SMS">📱</a>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">No customer alerts match this filter.</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
      </div>
    }

    <!-- TAB 2: ALL DISPATCH LOGS (EMAIL / SMS / WHATSAPP) -->
    @if (activeTab() === 'logs') {
      <div class="toolbar">
        <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
          <select [(ngModel)]="logChannel" (ngModelChange)="onLogFilterChange()" style="width:auto">
            @for (c of logChannels; track c.code) {
              <option [value]="c.code">{{ c.label }}</option>
            }
          </select>
          <select [(ngModel)]="logStatus" (ngModelChange)="onLogFilterChange()" style="width:auto">
            @for (s of logStatuses; track s.code) {
              <option [value]="s.code">{{ s.label }}</option>
            }
          </select>
          <select [(ngModel)]="logCategory" (ngModelChange)="onLogFilterChange()" style="width:auto">
            @for (cat of logCategories; track cat.code) {
              @if (cat.code !== 'LOGIN_OTP' || api.isAdminOrSuper()) {
                <option [value]="cat.code">{{ cat.label }}</option>
              }
            }
          </select>
          <input type="date" [(ngModel)]="logFromDate" (ngModelChange)="onLogFilterChange()" title="From Date" style="width:auto" />
          <input type="date" [(ngModel)]="logToDate" (ngModelChange)="onLogFilterChange()" title="To Date" style="width:auto" />
          <input [(ngModel)]="logSearch" (ngModelChange)="onLogSearchChange()" placeholder="Search recipient, text..." style="width:200px" />
        </div>
        <div class="mini-stats">
          <span class="pill pill-green">Sent: {{ logSummary()['sentCount'] ?? 0 }}</span>
          <span class="pill pill-red">Failed: {{ logSummary()['failedCount'] ?? 0 }}</span>
          <span class="pill pill-blue">Email: {{ logSummary()['emailSent'] ?? 0 }}</span>
        </div>
      </div>

      @if (logError()) {
        <div class="err-banner" style="margin-bottom:12px">{{ logError() }}</div>
      }

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Channel</th>
              <th>Recipient</th>
              <th>Message</th>
              <th>Status</th>
              <th>By</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (row of logs(); track row.id) {
              <tr>
                <td style="white-space:nowrap">
                  <small class="muted">{{ formatTime(row.createdAt) }}</small>
                </td>
                <td style="white-space:nowrap">
                  <span class="pill" [class]="channelPill(row.channel)">{{ row.channel }}</span><br>
                  <small class="muted">{{ row.provider }}</small>
                </td>
                <td style="white-space:nowrap">
                  <strong>{{ row.recipient }}</strong>
                  @if (row.recipientName) {
                    <br><small class="muted">{{ row.recipientName }}</small>
                  }
                </td>
                <td style="max-width:340px">
                  <span class="pill pill-gray" style="margin-right:4px">{{ row.category }}</span>
                  @if (row.subject) {
                    <strong style="font-size:.81rem">{{ row.subject }}</strong>
                  }
                  <div class="preview-clamp"><small class="muted">{{ row.messageBody }}</small></div>
                </td>
                <td style="white-space:nowrap">
                  <span class="pill" [class]="statusPill(row.status)" [title]="row.errorDetail || ''">{{ row.status }}</span>
                </td>
                <td style="white-space:nowrap">
                  <small>{{ row.triggeredBy || 'SYSTEM' }}</small>
                </td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="selectedLog.set(row)">View</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="muted">{{ msgs.MSG_LOGS_EMPTY }}</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="logTotal()" [limit]="logLimit()" [offset]="logOffset()" (pageChange)="onLogPage($event)" />
      </div>
    }

    <!-- TAB 3: MESSAGE TEMPLATES (DB-BACKED) -->
    @if (activeTab() === 'templates') {
      <div class="toolbar">
        <div class="muted" style="font-size:.83rem">
          All Email, SMS &amp; WhatsApp templates loaded from <code>admin.message_template</code>.
          @if (!canEditTemplates()) {
            <span class="pill pill-gray" style="margin-left:6px">Read-Only</span>
          }
        </div>
        @if (tplMsg()) {
          <span class="pill pill-green">{{ tplMsg() }}</span>
        }
      </div>

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Channel</th>
              <th>Template</th>
              <th>Subject / Preview</th>
              <th>Status</th>
              <th>Updated</th>
              <th></th>
            </tr>
          </thead>
          <tbody>
            @for (t of templates(); track t.id) {
              <tr>
                <td style="white-space:nowrap">
                  <span class="pill" [class]="channelPill(t.channel)">{{ t.channel }}</span>
                </td>
                <td>
                  <strong>{{ t.name }}</strong><br>
                  <code style="font-size:.73rem;color:var(--muted)">{{ t.templateCode }}</code>
                </td>
                <td style="max-width:340px">
                  @if (t.subject) {
                    <strong style="font-size:.8rem">{{ t.subject }}</strong><br>
                  }
                  <small class="muted">{{ t.description || t.placeholders }}</small>
                </td>
                <td style="white-space:nowrap">
                  <span class="pill" [class.pill-green]="t.active" [class.pill-gray]="!t.active">
                    {{ t.active ? 'Active' : 'Disabled' }}
                  </span>
                </td>
                <td style="white-space:nowrap">
                  <small class="muted">{{ t.updatedBy || 'SYSTEM' }}</small><br>
                  <small class="muted">{{ formatTime(t.updatedAt) }}</small>
                </td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="openTemplateModal(t)">
                    {{ canEditTemplates() ? '✏️ Edit / Preview' : '👁 Preview' }}
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="6" class="muted">No templates found.</td></tr>
            }
          </tbody>
        </table>
      </div>
    }

    <!-- TEMPLATE EDIT / PREVIEW MODAL -->
    @if (editingTpl()) {
      <div class="modal-backdrop" (click)="closeTemplateModal()">
        <div class="modal-card modal-wide" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">
            <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">
              <h3 style="margin:0">{{ editingTpl()!.name }}</h3>
              <span class="pill" [class]="channelPill(editingTpl()!.channel)">{{ editingTpl()!.channel }}</span>
              <code style="font-size:.74rem;color:var(--muted)">{{ editingTpl()!.templateCode }}</code>
            </div>
            <button type="button" class="btn btn-outline btn-sm" (click)="closeTemplateModal()">✕ Close</button>
          </div>

          @if (!canEditTemplates()) {
            <div class="info-note">{{ msgs.TEMPLATE_READ_ONLY }}</div>
          }

          <div class="tpl-split">
            <div class="tpl-pane">
              <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px">
                <strong style="font-size:.84rem">Template Editor</strong>
                <label class="toggle-inline">
                  <input type="checkbox" [(ngModel)]="tplDraft.active" [disabled]="!canEditTemplates()" />
                  <span>Active</span>
                </label>
              </div>
              @if (editingTpl()!.channel === 'EMAIL') {
                <div style="margin-bottom:10px">
                  <label>Email Subject</label>
                  <input [(ngModel)]="tplDraft.subject" [disabled]="!canEditTemplates()" placeholder="Email subject..." />
                </div>
              }
              <div style="margin-bottom:8px">
                <label>{{ editingTpl()!.channel === 'EMAIL' ? 'HTML Body Template' : 'Message Text Template' }}</label>
                <textarea
                  [(ngModel)]="tplDraft.bodyTemplate"
                  [disabled]="!canEditTemplates()"
                  rows="12"
                  class="tpl-textarea"
                ></textarea>
              </div>
              @if (placeholderList(editingTpl()!.placeholders).length > 0) {
                <div class="ph-wrap">
                  <small class="muted" style="margin-right:4px">Variables:</small>
                  @for (ph of placeholderList(editingTpl()!.placeholders); track ph) {
                    <button type="button" class="ph-chip" [disabled]="!canEditTemplates()" (click)="insertPlaceholder(ph)">{{ ph }}</button>
                  }
                </div>
              }
              @if (tplError()) {
                <div class="err-banner" style="margin-top:8px">{{ tplError() }}</div>
              }
              <div style="display:flex;gap:8px;margin-top:12px;flex-wrap:wrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="refreshTemplatePreview()" [disabled]="previewingTpl()">
                  {{ previewingTpl() ? 'Rendering...' : '↻ Update Preview' }}
                </button>
                @if (canEditTemplates()) {
                  <button type="button" class="btn btn-primary btn-sm" (click)="saveTemplate()" [disabled]="savingTpl()">
                    {{ savingTpl() ? 'Saving...' : 'Save Template' }}
                  </button>
                }
              </div>
            </div>

            <div class="tpl-pane">
              <strong style="font-size:.84rem;display:block;margin-bottom:8px">Live Preview (sample data)</strong>
              @if (tplPreview()?.subject && editingTpl()!.channel === 'EMAIL') {
                <div class="msg-box" style="margin-bottom:8px;font-size:.8rem">
                  <span class="muted">Subject:</span> <b>{{ tplPreview()!.subject }}</b>
                </div>
              }
              @if (editingTpl()!.channel === 'EMAIL') {
                <iframe class="tpl-iframe" sandbox="" [attr.srcdoc]="tplPreview()?.body || ''"></iframe>
              } @else {
                <div class="msg-box" style="white-space:pre-wrap;min-height:180px">{{ tplPreview()?.body || '' }}</div>
              }
            </div>
          </div>
        </div>
      </div>
    }

    <!-- MESSAGE DETAIL MODAL -->
    @if (selectedLog()) {
      <div class="modal-backdrop" (click)="selectedLog.set(null)">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">
            <h3 style="margin:0">Dispatch Log #{{ selectedLog()!.id }}</h3>
            <button type="button" class="btn btn-outline btn-sm" (click)="selectedLog.set(null)">✕ Close</button>
          </div>
          <div class="detail-meta-card">
            <div class="detail-row-pills">
              <div class="detail-item"><small class="muted">Channel</small><span class="pill" [class]="channelPill(selectedLog()!.channel)">{{ selectedLog()!.channel }}</span></div>
              <div class="detail-item"><small class="muted">Status</small><span class="pill" [class]="statusPill(selectedLog()!.status)">{{ selectedLog()!.status }}</span></div>
              <div class="detail-item"><small class="muted">Provider</small><b>{{ selectedLog()!.provider }}</b></div>
              <div class="detail-item"><small class="muted">Category</small><b>{{ selectedLog()!.category }}</b></div>
            </div>
            <div class="detail-row-fields">
              <div class="detail-item"><small class="muted">Recipient</small><b class="wrap-any">{{ selectedLog()!.recipient }}</b></div>
              <div class="detail-item"><small class="muted">Name</small><b>{{ selectedLog()!.recipientName || '—' }}</b></div>
              <div class="detail-item"><small class="muted">Triggered By</small><b>{{ selectedLog()!.triggeredBy || 'SYSTEM' }}</b></div>
              <div class="detail-item"><small class="muted">Time</small><b>{{ formatTime(selectedLog()!.createdAt) }}</b></div>
            </div>
          </div>
          @if (selectedLog()!.subject) {
            <div style="margin-top:12px">
              <small class="muted">Subject</small>
              <div class="msg-box" style="font-weight:700">{{ selectedLog()!.subject }}</div>
            </div>
          }
          <div style="margin-top:12px">
            <small class="muted">Message Content</small>
            <div class="msg-box" style="white-space:pre-wrap">{{ selectedLog()!.messageBody }}</div>
          </div>
          @if (selectedLog()!.providerResponse) {
            <div style="margin-top:10px">
              <small class="muted">Provider Response</small>
              <div class="msg-box mono">{{ selectedLog()!.providerResponse }}</div>
            </div>
          }
          @if (selectedLog()!.errorDetail) {
            <div style="margin-top:10px">
              <small class="muted" style="color:var(--soft-red-text)">Error Detail</small>
              <div class="msg-box mono err-box">{{ selectedLog()!.errorDetail }}</div>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .quota-card { background: var(--surface); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; color: var(--text); }
    .quota-card.quota-warn { border-color: var(--soft-amber-border); background: var(--soft-amber-bg); color: var(--soft-amber-text); }
    .quota-card.quota-limit { border-color: var(--soft-red-border); background: var(--soft-red-bg); color: var(--soft-red-text); }
    .quota-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 6px; font-size: 0.83rem; }
    .quota-badges { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .quota-track { width: 100%; height: 7px; background: var(--border); border-radius: 999px; overflow: hidden; }
    .quota-fill { height: 100%; background: #16A34A; border-radius: 999px; transition: width 0.3s ease; }
    .quota-fill.fill-warn { background: #D97706; }
    .quota-fill.fill-limit { background: #DC2626; }
    .quota-msg { margin-top: 6px; font-size: 0.78rem; font-weight: 600; }
    .quota-msg.warn { color: var(--soft-amber-text); }
    .quota-msg.limit { color: var(--soft-red-text); }
    .tab-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
    .tab-btn { background: transparent; border: 1px solid var(--border); border-radius: 8px; padding: 7px 14px; font-weight: 700; font-size: 0.83rem; color: var(--text); cursor: pointer; }
    .tab-btn.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .toolbar { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
    .mini-stats { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .row-actions { display: flex; gap: 5px; align-items: center; }
    .config-card { margin-bottom: 14px; border: 1.5px solid var(--soft-indigo-border); background: var(--surface); }
    .cfg-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 12px; }
    .cfg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin-bottom: 10px; }
    .cfg-split { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin: 10px 0; }
    .gw-box { background: var(--surface-alt); border: 1px solid var(--border); border-radius: 10px; padding: 12px; }
    .gw-box h4 { margin: 0 0 8px; color: var(--text); font-size: 0.9rem; }
    .cfg-actions { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-top: 8px; padding-top: 10px; border-top: 1px solid var(--border); }
    .toggle-inline { display: flex; align-items: center; gap: 7px; font-weight: 600; font-size: 0.84rem; color: var(--text); cursor: pointer; margin: 0; }
    .test-result { margin-top: 10px; background: var(--soft-blue-bg); border: 1px solid var(--soft-blue-border); border-radius: 8px; padding: 8px 12px; font-size: 0.8rem; color: var(--soft-blue-text); }
    .env-key-note { background: var(--soft-green-bg); border: 1px solid var(--soft-green-border); color: var(--soft-green-text); padding: 6px 10px; border-radius: 8px; font-size: 0.77rem; font-weight: 600; }
    .err-banner { background: var(--soft-red-bg); color: var(--soft-red-text); border: 1px solid var(--soft-red-border); padding: 9px 12px; border-radius: 8px; font-size: 0.83rem; font-weight: 600; }
    .btn-link { background: none; border: 0; padding: 2px 0; color: var(--indigo-mid); font-size: 0.72rem; cursor: pointer; text-decoration: underline; }
    .preview-clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .modal-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.6); display: flex; align-items: center; justify-content: center; z-index: 1200; padding: 18px; }
    .modal-card { background: var(--surface); color: var(--text); border: 1px solid var(--border); border-radius: 14px; padding: 22px; width: 100%; max-width: 660px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 60px rgba(0,0,0,.4); }
    .modal-card.modal-wide { max-width: 980px; }
    .tpl-split { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
    .tpl-pane { min-width: 0; }
    .tpl-textarea { width: 100%; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.77rem; line-height: 1.45; resize: vertical; }
    .ph-wrap { display: flex; gap: 5px; flex-wrap: wrap; align-items: center; }
    .ph-chip { background: var(--soft-indigo-bg); color: var(--soft-indigo-text); border: 1px solid var(--soft-indigo-border); border-radius: 6px; padding: 2px 7px; font-size: 0.71rem; font-family: ui-monospace, monospace; cursor: pointer; }
    .ph-chip:disabled { opacity: 0.6; cursor: default; }
    .tpl-iframe { width: 100%; height: 340px; border: 1px solid var(--border); border-radius: 10px; background: #F1F5F9; }
    .info-note { background: var(--surface-alt); border: 1px solid var(--border); color: var(--muted); padding: 8px 11px; border-radius: 8px; font-size: 0.8rem; margin-bottom: 12px; }
    .detail-meta-card { background: var(--surface-alt); border: 1px solid var(--border); border-radius: 10px; padding: 14px; display: flex; flex-direction: column; gap: 12px; }
    .detail-row-pills { display: grid; grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 10px; padding-bottom: 12px; border-bottom: 1px solid var(--border); }
    .detail-row-fields { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px 18px; }
    .detail-item { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; min-width: 0; font-size: 0.84rem; color: var(--text); }
    .detail-item small { font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.04em; font-weight: 600; }
    .wrap-any { overflow-wrap: anywhere; word-break: break-word; }
    .msg-box { margin-top: 4px; background: var(--surface-alt); border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-size: 0.84rem; color: var(--text); word-break: break-word; }
    .msg-box.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.76rem; }
    .err-box { background: var(--soft-red-bg); border-color: var(--soft-red-border); color: var(--soft-red-text); }
    @media (max-width: 900px) { .cfg-split, .tpl-split { grid-template-columns: 1fr; } }
    @media (max-width: 560px) { .detail-row-pills, .detail-row-fields { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
  `]
})
export class CustomerMessagesComponent implements OnInit {
  api = inject(AdminApiService);
  msgs = ADMIN_CONSTANTS.MESSAGES;
  logChannels = ADMIN_CONSTANTS.MESSAGE_LOGS.CHANNELS;
  logStatuses = ADMIN_CONSTANTS.MESSAGE_LOGS.STATUSES;
  logCategories = ADMIN_CONSTANTS.MESSAGE_LOGS.CATEGORIES;

  activeTab = signal<'alerts' | 'logs' | 'templates'>('alerts');

  // Tab 3 state (DB Message Templates)
  templates = signal<any[]>([]);
  editingTpl = signal<any | null>(null);
  tplDraft: { subject: string; bodyTemplate: string; active: boolean } = { subject: '', bodyTemplate: '', active: true };
  tplPreview = signal<{ channel: string; subject: string; body: string } | null>(null);
  savingTpl = signal(false);
  previewingTpl = signal(false);
  tplError = signal('');
  tplMsg = signal('');

  // Tab 1 state
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  summary = signal<Record<string, any>>({});
  filterChannel = 'ALL';
  search = '';
  private searchTimer: any;

  // Tab 2 state (All Dispatch Logs)
  logs = signal<any[]>([]);
  logTotal = signal(0);
  logLimit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  logOffset = signal(0);
  logSummary = signal<Record<string, any>>({});
  logError = signal('');
  logChannel = 'ALL';
  logStatus = 'ALL';
  logCategory = 'ALL';
  logFromDate = '';
  logToDate = '';
  logSearch = '';
  selectedLog = signal<any | null>(null);
  private logSearchTimer: any;

  // Gateway config state (collapsed by default)
  showConfig = signal(false);
  savingCfg = signal(false);
  testing = signal(false);
  cfgMsg = signal('');
  testResult = signal<any | null>(null);
  testPhone = '';
  testEmail = '';

  cfg: any = {
    businessPhone: '',
    businessLabel: '',
    autoSendEnabled: true,
    whatsappProvider: 'NONE',
    whatsappPhoneNumberId: '',
    whatsappApiToken: '',
    whatsappTemplateName: '',
    whatsappTemplateLang: 'en',
    whatsappWebhookUrl: '',
    smsProvider: 'NONE',
    smsGatewayUrl: '',
    smsGatewayToken: '',
    smsSenderId: ''
  };

  ngOnInit() {
    this.load();
    this.loadLogs();
    this.loadTemplates();
    if (this.api.isAdminOrSuper()) {
      this.api.getMessagingConfig().subscribe(c => {
        this.cfg = { ...this.cfg, ...c, whatsappApiToken: '', smsGatewayToken: '' };
      });
    }
  }

  canEditTemplates(): boolean {
    return this.api.isSuperAdmin() || this.api.hasAction('MANAGE_TEMPLATES');
  }

  switchTab(tab: 'alerts' | 'logs' | 'templates') {
    this.activeTab.set(tab);
    if (tab === 'logs') this.loadLogs();
    else if (tab === 'templates') this.loadTemplates();
    else this.load();
  }

  refreshActiveTab() {
    if (this.activeTab() === 'logs') this.loadLogs();
    else if (this.activeTab() === 'templates') this.loadTemplates();
    else {
      this.load();
      this.api.messageLogQuota().subscribe({ next: q => this.logSummary.set(q), error: () => {} });
    }
  }

  loadTemplates() {
    this.api.messageTemplates().subscribe({
      next: rows => this.templates.set(rows || []),
      error: () => {}
    });
  }

  openTemplateModal(t: any) {
    this.editingTpl.set(t);
    this.tplError.set('');
    this.tplMsg.set('');
    this.tplDraft = {
      subject: t.subject || '',
      bodyTemplate: t.bodyTemplate || '',
      active: t.active !== false
    };
    this.tplPreview.set(null);
    this.refreshTemplatePreview();
  }

  closeTemplateModal() {
    this.editingTpl.set(null);
    this.tplPreview.set(null);
    this.tplError.set('');
  }

  refreshTemplatePreview() {
    const t = this.editingTpl();
    if (!t) return;
    this.previewingTpl.set(true);
    this.api.previewMessageTemplate(t.id, {
      subject: this.tplDraft.subject,
      bodyTemplate: this.tplDraft.bodyTemplate
    }).subscribe({
      next: res => { this.tplPreview.set(res); this.previewingTpl.set(false); },
      error: () => this.previewingTpl.set(false)
    });
  }

  saveTemplate() {
    const t = this.editingTpl();
    if (!t || !this.canEditTemplates()) return;
    if (!this.tplDraft.bodyTemplate.trim()) {
      this.tplError.set(this.msgs.TEMPLATE_BODY_REQUIRED);
      return;
    }
    this.savingTpl.set(true);
    this.tplError.set('');
    this.api.updateMessageTemplate(t.id, {
      subject: this.tplDraft.subject,
      bodyTemplate: this.tplDraft.bodyTemplate,
      active: this.tplDraft.active
    }).subscribe({
      next: saved => {
        this.savingTpl.set(false);
        this.templates.update(list => list.map(item => item.id === saved.id ? saved : item));
        this.tplMsg.set(this.msgs.TEMPLATE_SAVED);
        this.closeTemplateModal();
      },
      error: err => {
        this.savingTpl.set(false);
        this.tplError.set(err?.error?.message || this.msgs.TEMPLATE_SAVE_ERROR);
      }
    });
  }

  placeholderList(raw?: string): string[] {
    if (!raw) return [];
    return raw.split(',').map(s => s.trim()).filter(Boolean);
  }

  insertPlaceholder(ph: string) {
    if (!this.canEditTemplates()) return;
    this.tplDraft.bodyTemplate = (this.tplDraft.bodyTemplate || '') + ph;
  }

  load() {
    this.api.customerNotificationsPage(this.limit(), this.offset(), this.filterChannel, this.search).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
      if (res.summary) this.summary.set(res.summary);
    });
  }

  loadLogs() {
    this.logError.set('');
    this.api.messageLogsPage({
      limit: this.logLimit(),
      offset: this.logOffset(),
      channel: this.logChannel,
      status: this.logStatus,
      category: this.logCategory,
      fromDate: this.logFromDate,
      toDate: this.logToDate,
      q: this.logSearch
    }).subscribe({
      next: res => {
        this.logs.set(res.items);
        this.logTotal.set(res.total);
        if (res.summary) this.logSummary.set(res.summary);
      },
      error: err => this.logError.set(err?.error?.message || this.msgs.MSG_LOGS_LOAD_ERROR)
    });
  }

  onFilterChange() { this.offset.set(0); this.load(); }
  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.offset.set(0); this.load(); }, 250);
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }

  onLogFilterChange() { this.logOffset.set(0); this.loadLogs(); }
  onLogSearchChange() {
    clearTimeout(this.logSearchTimer);
    this.logSearchTimer = setTimeout(() => { this.logOffset.set(0); this.loadLogs(); }, 250);
  }
  onLogPage(e: PageEvent) { this.logLimit.set(e.limit); this.logOffset.set(e.offset); this.loadLogs(); }

  clearSavedToken(channel: 'WHATSAPP' | 'SMS') {
    this.savingCfg.set(true);
    this.cfgMsg.set('');
    const payload = channel === 'WHATSAPP'
      ? { clearWhatsappToken: true }
      : { clearSmsToken: true };
    this.api.saveMessagingConfig(payload).subscribe({
      next: res => {
        this.cfg = { ...this.cfg, ...res, whatsappApiToken: '', smsGatewayToken: '' };
        this.savingCfg.set(false);
        this.cfgMsg.set(this.msgs.MSG_CONFIG_SAVED);
      },
      error: () => this.savingCfg.set(false)
    });
  }

  saveConfig() {
    this.savingCfg.set(true);
    this.cfgMsg.set('');
    this.api.saveMessagingConfig(this.cfg).subscribe({
      next: res => {
        this.cfg = { ...this.cfg, ...res, whatsappApiToken: '', smsGatewayToken: '' };
        this.savingCfg.set(false);
        this.cfgMsg.set(this.msgs.MSG_CONFIG_SAVED);
      },
      error: () => this.savingCfg.set(false)
    });
  }

  runTestSend() {
    if (!this.testPhone.trim() && !this.testEmail.trim()) return;
    this.testing.set(true);
    this.testResult.set(null);
    this.api.testMessagingConfig(this.testPhone.trim(), this.testEmail.trim() || undefined).subscribe({
      next: res => {
        this.testResult.set(res);
        this.testing.set(false);
        this.loadLogs();
      },
      error: () => this.testing.set(false)
    });
  }

  retryAuto(n: any) {
    this.api.retryNotificationAutoSend(n.id).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
      this.loadLogs();
    });
  }

  toggleChannel(n: any, channel: 'WHATSAPP' | 'SMS', sent: boolean) {
    this.api.markNotificationChannelSent(n.id, channel, sent).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
    });
  }

  quotaPill(): string {
    const st = this.logSummary()['emailQuotaStatus'];
    if (st === 'LIMIT_REACHED') return 'pill-red';
    if (st === 'NEAR_LIMIT') return 'pill-amber';
    return 'pill-green';
  }

  channelPill(ch: string): string {
    if (ch === 'EMAIL') return 'pill-blue';
    if (ch === 'WHATSAPP') return 'pill-green';
    return 'pill-amber';
  }

  statusPill(st: string): string {
    if (st === 'SENT') return 'pill-green';
    if (st === 'FAILED') return 'pill-red';
    if (st === 'NOT_CONFIGURED') return 'pill-amber';
    return 'pill-gray';
  }

  formatTime(iso?: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleString();
  }
}
