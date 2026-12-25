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
        <h2>Messages, Alerts &amp; Dispatch Logs</h2>
        <p class="muted">Unified Email, SMS &amp; WhatsApp delivery (Brevo HTTPS 443 / Meta / Fast2SMS) with full message history &amp; content viewer</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        @if (api.isAdminOrSuper()) {
          <button type="button" class="btn btn-primary btn-sm" (click)="showConfig.set(!showConfig())">
            ⚙️ {{ showConfig() ? 'Hide' : 'Configure' }} Business Auto-Sender
          </button>
        }
        <button type="button" class="btn btn-outline btn-sm" (click)="refreshActiveTab()">↻ Refresh</button>
      </div>
    </div>

    <div class="quota-card"
         [class.quota-warn]="logSummary()['emailQuotaStatus'] === 'NEAR_LIMIT'"
         [class.quota-limit]="logSummary()['emailQuotaStatus'] === 'LIMIT_REACHED'">
      <div class="quota-head">
        <div>
          <strong>📊 Daily Free Email Quota</strong>
          <small class="muted" style="margin-left:8px">
            Sent today: <b>{{ logSummary()['emailSentToday'] ?? 0 }}</b> / <b>{{ logSummary()['dailyEmailLimit'] ?? 0 }}</b>
            @if ((logSummary()['dailyEmailLimit'] ?? 0) > 0) {
              · Remaining: <b>{{ logSummary()['emailRemainingToday'] ?? 0 }}</b>
            }
          </small>
        </div>
        <div class="quota-badges">
          <span class="pill" [class]="quotaPill()">{{ logSummary()['emailUsagePercent'] ?? 0 }}% Used</span>
          @if ((logSummary()['emailFailedToday'] ?? 0) > 0) {
            <span class="pill pill-red">Failed today: {{ logSummary()['emailFailedToday'] }}</span>
          }
          <span class="pill pill-green">SMS today: {{ logSummary()['smsSentToday'] ?? 0 }}</span>
          <span class="pill pill-green">WA today: {{ logSummary()['whatsappSentToday'] ?? 0 }}</span>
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
        📬 Customer Alerts ({{ summary()['totalAll'] ?? total() }})
      </button>
      <button type="button" class="tab-btn" [class.active]="activeTab() === 'logs'" (click)="switchTab('logs')">
        📋 All Dispatch Logs — Email / SMS / WA ({{ logSummary()['totalAll'] ?? logTotal() }})
      </button>
    </div>

    @if (api.isAdminOrSuper() && showConfig()) {
      <div class="card config-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <h3 style="color:var(--indigo);font-size:1.05rem;margin:0 0 2px">🏢 Central Business Sender &amp; Auto-Messaging Gateway</h3>
            <small class="muted">Email, SMS &amp; WhatsApp send automatically on bookings, status updates, staff alerts &amp; 2FA OTPs.</small>
          </div>
          <label class="toggle-inline">
            <input type="checkbox" [(ngModel)]="cfg.autoSendEnabled" />
            <span>Auto-Send Enabled on Status Update</span>
          </label>
        </div>

        <div class="cfg-grid">
          <div>
            <label>Business Mobile / WhatsApp Number (with country code)</label>
            <input [(ngModel)]="cfg.businessPhone" placeholder="e.g. 916353176471" />
          </div>
          <div>
            <label>Business Sender Display Name</label>
            <input [(ngModel)]="cfg.businessLabel" placeholder="Aarogyam Diagnostic Centre (Patan)" />
          </div>
        </div>

        <div class="cfg-split">
          <div class="gw-box">
            <h4>💬 WhatsApp Business Auto-Sender</h4>
            <div style="margin-bottom:10px">
              <label>WhatsApp Provider</label>
              <select [(ngModel)]="cfg.whatsappProvider">
                @for (p of api.lookupList('WA_PROVIDER'); track p.id) {
                  <option [value]="p.optionCode" [selected]="p.optionCode === cfg.whatsappProvider">{{ p.optionLabel }}</option>
                }
              </select>
            </div>
            @if (cfg.whatsappProvider === 'BREVO_WHATSAPP') {
              <div class="cfg-grid">
                <div>
                  <label>Brevo WhatsApp Sender Number (blank = Business Phone)</label>
                  <input [(ngModel)]="cfg.whatsappPhoneNumberId" placeholder="e.g. 916353176471" />
                </div>
                <div>
                  <label>Approved Numeric Template ID (optional)</label>
                  <input [(ngModel)]="cfg.whatsappTemplateName" placeholder="e.g. 12" />
                </div>
                <div>
                  <label>Brevo API Key Override {{ cfg.hasWhatsappToken ? '(Saved)' : '(blank = uses BREVO_API_KEY env)' }}</label>
                  <input [(ngModel)]="cfg.whatsappApiToken" type="password" placeholder="Leave blank to reuse BREVO_API_KEY" />
                </div>
              </div>
              <small class="muted">Uses Brevo HTTPS API (port 443) — works on Render Free Tier.</small>
            } @else if (cfg.whatsappProvider === 'META_CLOUD_API') {
              <div class="cfg-grid">
                <div>
                  <label>Meta Phone Number ID</label>
                  <input [(ngModel)]="cfg.whatsappPhoneNumberId" placeholder="e.g. 4829104729183" />
                </div>
                <div>
                  <label>Meta Access Token {{ cfg.hasWhatsappToken ? '(Saved — enter new to replace)' : '' }}</label>
                  <input [(ngModel)]="cfg.whatsappApiToken" type="password" placeholder="EAAG..." />
                </div>
                <div>
                  <label>Approved Template Name (Optional — blank = plain text)</label>
                  <input [(ngModel)]="cfg.whatsappTemplateName" placeholder="booking_status_update" />
                </div>
                <div>
                  <label>Template Language</label>
                  <input [(ngModel)]="cfg.whatsappTemplateLang" placeholder="en" />
                </div>
              </div>
            } @else if (cfg.whatsappProvider === 'CUSTOM_WEBHOOK') {
              <div class="cfg-grid">
                <div>
                  <label>Business WhatsApp Bridge / Webhook URL</label>
                  <input [(ngModel)]="cfg.whatsappWebhookUrl" placeholder="https://your-business-wa-bridge/send" />
                </div>
                <div>
                  <label>Bearer Token / Secret {{ cfg.hasWhatsappToken ? '(Saved)' : '' }}</label>
                  <input [(ngModel)]="cfg.whatsappApiToken" type="password" placeholder="Optional API secret" />
                </div>
              </div>
            } @else {
              <small class="muted">Select <b>Brevo WhatsApp</b>, <b>Meta Cloud API</b>, or <b>Webhook</b> for automatic WhatsApp delivery.</small>
            }
          </div>

          <div class="gw-box">
            <h4>📱 Business SIM / SMS Auto-Sender</h4>
            <div style="margin-bottom:10px">
              <label>SMS Provider</label>
              <select [(ngModel)]="cfg.smsProvider">
                @for (p of api.lookupList('SMS_PROVIDER'); track p.id) {
                  <option [value]="p.optionCode" [selected]="p.optionCode === cfg.smsProvider">{{ p.optionLabel }}</option>
                }
              </select>
            </div>
            @if (cfg.smsProvider === 'BREVO_SMS') {
              <div class="cfg-grid">
                <div>
                  <label>SMS Sender Name (max 11 chars)</label>
                  <input [(ngModel)]="cfg.smsSenderId" maxlength="11" placeholder="Aarogyam" />
                </div>
                <div>
                  <label>Brevo API Key Override {{ cfg.hasSmsToken ? '(Saved)' : '(blank = uses BREVO_API_KEY env)' }}</label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" placeholder="Leave blank to reuse BREVO_API_KEY" />
                </div>
              </div>
              <small class="muted">Uses Brevo Transactional SMS API (HTTPS 443) — requires SMS credits in Brevo.</small>
            } @else if (cfg.smsProvider === 'ANDROID_SMS_GATEWAY') {
              <div class="cfg-grid">
                <div>
                  <label>Business Android SMS Gateway URL (e.g. SMSGate)</label>
                  <input [(ngModel)]="cfg.smsGatewayUrl" placeholder="https://api.sms-gate.app/3rdparty/v1/message" />
                </div>
                <div>
                  <label>Gateway Credentials (user:password or Token) {{ cfg.hasSmsToken ? '(Saved)' : '' }}</label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" placeholder="username:password" />
                </div>
              </div>
            } @else if (cfg.smsProvider === 'FAST2SMS') {
              <div class="cfg-grid">
                <div>
                  <label>Fast2SMS API Key {{ cfg.hasSmsToken ? '(Saved)' : '' }}</label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" placeholder="Fast2SMS Authorization Key" />
                </div>
                <div>
                  <label>DLT Sender ID (Optional)</label>
                  <input [(ngModel)]="cfg.smsSenderId" placeholder="AAROGY" />
                </div>
              </div>
            } @else if (cfg.smsProvider === 'CUSTOM_WEBHOOK') {
              <div class="cfg-grid">
                <div>
                  <label>Custom SMS Webhook URL</label>
                  <input [(ngModel)]="cfg.smsGatewayUrl" placeholder="https://your-sms-gateway/send" />
                </div>
                <div>
                  <label>Bearer Token {{ cfg.hasSmsToken ? '(Saved)' : '' }}</label>
                  <input [(ngModel)]="cfg.smsGatewayToken" type="password" placeholder="Optional API key" />
                </div>
              </div>
            } @else {
              <small class="muted">Connect <b>Brevo SMS</b>, <b>Android SIM Gateway</b>, or <b>Fast2SMS</b> for automatic SMS delivery.</small>
            }
          </div>
        </div>

        <div class="cfg-actions">
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <button type="button" class="btn btn-primary" (click)="saveConfig()" [disabled]="savingCfg()">
              {{ savingCfg() ? 'Saving...' : '💾 Save Business Config' }}
            </button>
            @if (cfgMsg()) { <span class="pill pill-green">{{ cfgMsg() }}</span> }
          </div>

          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <input [(ngModel)]="testPhone" placeholder="Test 10-digit mobile..." style="width:165px" />
            <input [(ngModel)]="testEmail" type="email" placeholder="Test email (optional)..." style="width:200px" />
            <button type="button" class="btn btn-outline btn-sm" (click)="runTestSend()" [disabled]="testing()">
              {{ testing() ? 'Testing...' : '⚡ Test All Channels' }}
            </button>
          </div>
        </div>

        @if (testResult()) {
          <div class="test-result">
            <strong>Test Dispatch Result (From Business No: +{{ testResult()!.businessPhone }} → {{ testResult()!.to }}):</strong>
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
      <div class="filter-bar">
        <select [(ngModel)]="filterChannel" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Messages</option>
          <option value="WA_NOT_SENT">WhatsApp Not Sent</option>
          <option value="WA_SENT">WhatsApp Sent</option>
          <option value="SMS_NOT_SENT">SMS Not Sent</option>
          <option value="SMS_SENT">SMS Sent</option>
          <option value="UNREAD">Mobile Push Unread</option>
          <option value="READ">Read by Customer</option>
        </select>
        <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Search customer, phone, #booking..." style="width:240px" />
      </div>

      <div class="msg-stats">
        <div class="stat-pill">Active Business Sender: <b>+{{ cfg.businessPhone || '—' }}</b></div>
        <div class="stat-pill">Total Alerts: <b>{{ summary()['totalAll'] ?? total() }}</b></div>
        <div class="stat-pill green">WhatsApp Sent: <b>{{ summary()['waSent'] ?? 0 }}</b></div>
        <div class="stat-pill amber">WhatsApp Not Sent: <b>{{ (summary()['totalAll'] ?? total()) - (summary()['waSent'] ?? 0) }}</b></div>
        <div class="stat-pill green">SMS Sent: <b>{{ summary()['smsSent'] ?? 0 }}</b></div>
        <div class="stat-pill blue">Read by Customer: <b>{{ summary()['readCount'] ?? 0 }}</b></div>
      </div>

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Alert / Booking</th>
              <th>Customer &amp; Mobile</th>
              <th>Status &amp; Message</th>
              <th>Mobile Push Read?</th>
              <th>WhatsApp Status</th>
              <th>SMS Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (n of list(); track n.id) {
              <tr>
                <td>
                  <b>#{{ n.id }}</b><br>
                  <small class="muted">Booking #{{ n.bookingId }}</small>
                </td>
                <td>
                  <strong>{{ n.patientName }}</strong><br>
                  <small class="muted">📱 {{ n.phone }}</small>
                </td>
                <td style="max-width:320px">
                  <span class="pill pill-blue" style="margin-bottom:4px">{{ n.status }}</span><br>
                  <small>{{ n.message }}</small><br>
                  <small class="muted">{{ formatTime(n.createdAt) }}</small>
                </td>
                <td>
                  @if (n.read) {
                    <span class="pill pill-green">👁️ Read by Customer</span>
                  } @else {
                    <span class="pill pill-blue">🔔 Alert Queued (Unread)</span>
                  }
                </td>
                <td>
                  @if (n.whatsappSent) {
                    <span class="pill pill-green">✅ {{ n.whatsappDeliveryState === 'AUTO_SENT' ? 'Auto-Sent' : 'Sent' }}</span><br>
                    <small class="muted">{{ n.whatsappSentBy || '' }} · {{ formatTime(n.whatsappSentAt) }}</small><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'WHATSAPP', false)">Mark Not Sent</button>
                  } @else if (n.whatsappDeliveryState === 'FAILED') {
                    <span class="pill pill-red">⚠️ Auto-Failed</span><br>
                    <small style="color:#991B1B;font-size:.72rem">{{ n.whatsappError }}</small>
                  } @else if (n.whatsappDeliveryState === 'NOT_CONFIGURED') {
                    <span class="pill pill-amber">⚙️ Setup Needed</span><br>
                    <small class="muted" style="font-size:.72rem">Configure Business WA Gateway above</small>
                  } @else {
                    <span class="pill pill-amber">⏳ Not Sent</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'WHATSAPP', true)">Mark Sent</button>
                  }
                </td>
                <td>
                  @if (n.smsSent) {
                    <span class="pill pill-green">✅ {{ n.smsDeliveryState === 'AUTO_SENT' ? 'Auto-Sent' : 'Sent' }}</span><br>
                    <small class="muted">{{ n.smsSentBy || '' }} · {{ formatTime(n.smsSentAt) }}</small><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'SMS', false)">Mark Not Sent</button>
                  } @else if (n.smsDeliveryState === 'FAILED') {
                    <span class="pill pill-red">⚠️ Auto-Failed</span><br>
                    <small style="color:#991B1B;font-size:.72rem">{{ n.smsError }}</small>
                  } @else if (n.smsDeliveryState === 'NOT_CONFIGURED') {
                    <span class="pill pill-gray">⚙️ Setup Needed</span><br>
                    <small class="muted" style="font-size:.72rem">Configure Business SMS Gateway</small>
                  } @else {
                    <span class="pill pill-gray">⏳ Not Sent</span><br>
                    <button type="button" class="btn-link" (click)="toggleChannel(n, 'SMS', true)">Mark Sent</button>
                  }
                </td>
                <td>
                  <div style="display:flex;flex-direction:column;gap:5px">
                    <button type="button" class="btn btn-primary btn-sm" (click)="retryAuto(n)">
                      ⚡ Auto-Send (All Channels)
                    </button>
                    <div style="display:flex;gap:4px">
                      <a [href]="api.whatsappCustomerUrl(n)" target="_blank" rel="noopener"
                         (click)="toggleChannel(n, 'WHATSAPP', true)" class="btn btn-outline btn-sm" title="Manual WA">💬</a>
                      <a [href]="api.smsCustomerUrl(n)"
                         (click)="toggleChannel(n, 'SMS', true)" class="btn btn-outline btn-sm" title="Manual SMS">📱</a>
                    </div>
                  </div>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="7" class="muted">No customer message records match this filter.</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
      </div>
    }

    <!-- TAB 2: ALL DISPATCH LOGS (EMAIL / SMS / WHATSAPP) -->
    @if (activeTab() === 'logs') {
      <div class="msg-stats">
        <div class="stat-pill">Total Logged: <b>{{ logSummary()['totalAll'] ?? 0 }}</b></div>
        <div class="stat-pill green">Total Sent: <b>{{ logSummary()['sentCount'] ?? 0 }}</b></div>
        <div class="stat-pill red">Failed: <b>{{ logSummary()['failedCount'] ?? 0 }}</b></div>
        <div class="stat-pill blue">Email Sent: <b>{{ logSummary()['emailSent'] ?? 0 }}</b></div>
        <div class="stat-pill green">SMS Sent: <b>{{ logSummary()['smsSent'] ?? 0 }}</b></div>
        <div class="stat-pill green">WhatsApp Sent: <b>{{ logSummary()['whatsappSent'] ?? 0 }}</b></div>
      </div>

      <div class="filter-bar">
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
        <input [(ngModel)]="logSearch" (ngModelChange)="onLogSearchChange()" placeholder="Search recipient, message, provider..." style="width:240px" />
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
              <th>Category &amp; Provider</th>
              <th>Recipient</th>
              <th>Subject &amp; Message</th>
              <th>Status</th>
              <th>Triggered By</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            @for (row of logs(); track row.id) {
              <tr>
                <td style="white-space:nowrap">
                  <b>#{{ row.id }}</b><br>
                  <small class="muted">{{ formatTime(row.createdAt) }}</small>
                </td>
                <td>
                  <span class="pill" [class]="channelPill(row.channel)">
                    {{ row.channel === 'EMAIL' ? '✉️' : (row.channel === 'WHATSAPP' ? '💬' : '📱') }} {{ row.channel }}
                  </span>
                </td>
                <td>
                  <span class="pill pill-gray">{{ row.category }}</span><br>
                  <small class="muted">{{ row.provider }}</small>
                </td>
                <td>
                  <strong>{{ row.recipient }}</strong>
                  @if (row.recipientName) {
                    <br><small class="muted">{{ row.recipientName }}</small>
                  }
                </td>
                <td style="max-width:300px">
                  @if (row.subject) {
                    <strong style="font-size:.82rem">{{ row.subject }}</strong><br>
                  }
                  <small class="muted preview-clamp">{{ row.messageBody }}</small>
                </td>
                <td>
                  <span class="pill" [class]="statusPill(row.status)">{{ row.status }}</span>
                  @if (row.errorDetail) {
                    <br><small style="color:#991B1B;font-size:.7rem">{{ truncate(row.errorDetail, 60) }}</small>
                  }
                </td>
                <td>
                  <small>{{ row.triggeredBy || 'SYSTEM' }}</small>
                  @if (row.entityType) {
                    <br><small class="muted">{{ row.entityType }}{{ row.entityId ? ' #' + row.entityId : '' }}</small>
                  }
                </td>
                <td>
                  <button type="button" class="btn btn-outline btn-sm" (click)="selectedLog.set(row)">
                    👁️ View
                  </button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="8" class="muted">{{ msgs.MSG_LOGS_EMPTY }}</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="logTotal()" [limit]="logLimit()" [offset]="logOffset()" (pageChange)="onLogPage($event)" />
      </div>
    }

    <!-- MESSAGE DETAIL MODAL -->
    @if (selectedLog()) {
      <div class="modal-backdrop" (click)="selectedLog.set(null)">
        <div class="modal-card" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:12px">
            <h3 style="margin:0">📨 Dispatch Log #{{ selectedLog()!.id }}</h3>
            <button type="button" class="btn btn-outline btn-sm" (click)="selectedLog.set(null)">✕ Close</button>
          </div>
          <div class="detail-grid">
            <div><small class="muted">Channel</small><br><span class="pill" [class]="channelPill(selectedLog()!.channel)">{{ selectedLog()!.channel }}</span></div>
            <div><small class="muted">Status</small><br><span class="pill" [class]="statusPill(selectedLog()!.status)">{{ selectedLog()!.status }}</span></div>
            <div><small class="muted">Provider</small><br><b>{{ selectedLog()!.provider }}</b></div>
            <div><small class="muted">Category</small><br><b>{{ selectedLog()!.category }}</b></div>
            <div><small class="muted">Recipient</small><br><b>{{ selectedLog()!.recipient }}</b></div>
            <div><small class="muted">Recipient Name</small><br><b>{{ selectedLog()!.recipientName || '—' }}</b></div>
            <div><small class="muted">Triggered By</small><br><b>{{ selectedLog()!.triggeredBy || 'SYSTEM' }}</b></div>
            <div><small class="muted">Sent At</small><br><b>{{ formatTime(selectedLog()!.createdAt) }}</b></div>
          </div>
          @if (selectedLog()!.subject) {
            <div style="margin-top:12px">
              <small class="muted">Subject</small>
              <div class="msg-box" style="font-weight:700">{{ selectedLog()!.subject }}</div>
            </div>
          }
          <div style="margin-top:12px">
            <small class="muted">Exact Message Content Sent</small>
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
              <small class="muted" style="color:#991B1B">Error Detail</small>
              <div class="msg-box mono err-box">{{ selectedLog()!.errorDetail }}</div>
            </div>
          }
        </div>
      </div>
    }
  `,
  styles: [`
    .tab-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 14px; border-bottom: 1px solid var(--border); padding-bottom: 8px; }
    .quota-card { background: #fff; border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; margin-bottom: 14px; }
    .quota-card.quota-warn { border-color: #FCD34D; background: #FFFBEB; }
    .quota-card.quota-limit { border-color: #FCA5A5; background: #FEF2F2; }
    .quota-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 8px; font-size: 0.85rem; }
    .quota-badges { display: flex; gap: 6px; flex-wrap: wrap; align-items: center; }
    .quota-track { width: 100%; height: 9px; background: #E2E8F0; border-radius: 999px; overflow: hidden; }
    .quota-fill { height: 100%; background: #16A34A; border-radius: 999px; transition: width 0.3s ease; }
    .quota-fill.fill-warn { background: #D97706; }
    .quota-fill.fill-limit { background: #DC2626; }
    .quota-msg { margin-top: 8px; font-size: 0.79rem; font-weight: 600; }
    .quota-msg.warn { color: #92400E; }
    .quota-msg.limit { color: #991B1B; }
    .tab-btn { background: transparent; border: 1px solid var(--border); border-radius: 8px; padding: 8px 14px; font-weight: 700; font-size: 0.84rem; color: #334155; cursor: pointer; }
    .tab-btn.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .filter-bar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; margin-bottom: 12px; }
    .config-card { margin-bottom: 16px; border: 1.5px solid #C7D2FE; background: #FAFBFD; }
    .cfg-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; margin-bottom: 12px; }
    .cfg-split { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; margin: 12px 0; }
    .gw-box { background: #fff; border: 1px solid var(--border); border-radius: 10px; padding: 14px; }
    .gw-box h4 { margin: 0 0 10px; color: #0F172A; font-size: 0.92rem; }
    .cfg-actions { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; margin-top: 10px; }
    .toggle-inline { display: flex; align-items: center; gap: 7px; font-weight: 700; color: #0F172A; cursor: pointer; margin: 0; }
    .test-result { margin-top: 12px; background: #EFF6FF; border: 1px solid #BFDBFE; border-radius: 8px; padding: 10px 12px; font-size: 0.82rem; color: #1E3A8A; }
    .msg-stats { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
    .stat-pill { background: #fff; border: 1px solid var(--border); padding: 7px 12px; border-radius: 9px; font-size: 0.82rem; color: #334155; }
    .stat-pill.green { border-color: #BBF7D0; background: #F0FDF4; color: #166534; }
    .stat-pill.amber { border-color: #FDE68A; background: #FFFBEB; color: #92400E; }
    .stat-pill.blue { border-color: #BFDBFE; background: #EFF6FF; color: #1E40AF; }
    .stat-pill.red { border-color: #FECACA; background: #FEF2F2; color: #991B1B; }
    .err-banner { background: #FEE2E2; color: #991B1B; padding: 9px 12px; border-radius: 8px; font-size: 0.83rem; font-weight: 600; }
    .btn-link { background: none; border: 0; padding: 2px 0; color: var(--indigo); font-size: 0.72rem; cursor: pointer; text-decoration: underline; }
    .preview-clamp { display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .modal-backdrop { position: fixed; inset: 0; background: rgba(15,23,42,.55); display: flex; align-items: center; justify-content: center; z-index: 1200; padding: 18px; }
    .modal-card { background: #fff; border-radius: 14px; padding: 22px; width: 100%; max-width: 660px; max-height: 90vh; overflow-y: auto; box-shadow: 0 24px 60px rgba(0,0,0,.35); }
    .detail-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 10px; background: #F8FAFC; border: 1px solid var(--border); border-radius: 10px; padding: 12px; font-size: 0.83rem; }
    .msg-box { margin-top: 4px; background: #F8FAFC; border: 1px solid var(--border); border-radius: 8px; padding: 10px 12px; font-size: 0.84rem; color: #0F172A; word-break: break-word; }
    .msg-box.mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 0.76rem; }
    .err-box { background: #FEF2F2; border-color: #FECACA; color: #991B1B; }
    @media (max-width: 900px) { .cfg-split { grid-template-columns: 1fr; } }
  `]
})
export class CustomerMessagesComponent implements OnInit {
  api = inject(AdminApiService);
  msgs = ADMIN_CONSTANTS.MESSAGES;
  logChannels = ADMIN_CONSTANTS.MESSAGE_LOGS.CHANNELS;
  logStatuses = ADMIN_CONSTANTS.MESSAGE_LOGS.STATUSES;
  logCategories = ADMIN_CONSTANTS.MESSAGE_LOGS.CATEGORIES;

  activeTab = signal<'alerts' | 'logs'>('alerts');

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

  // Gateway config state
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
    if (this.api.isAdminOrSuper()) {
      this.api.getMessagingConfig().subscribe(c => {
        this.cfg = { ...this.cfg, ...c, whatsappApiToken: '', smsGatewayToken: '' };
        if (c.whatsappProvider === 'NONE' && c.smsProvider === 'NONE') {
          this.showConfig.set(true);
        }
      });
    }
  }

  switchTab(tab: 'alerts' | 'logs') {
    this.activeTab.set(tab);
    if (tab === 'logs') this.loadLogs();
    else this.load();
  }

  refreshActiveTab() {
    if (this.activeTab() === 'logs') this.loadLogs();
    else {
      this.load();
      this.api.messageLogQuota().subscribe({ next: q => this.logSummary.set(q), error: () => {} });
    }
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

  truncate(s: string, max: number): string {
    return s && s.length > max ? s.slice(0, max) + '…' : (s || '');
  }

  formatTime(iso?: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleString();
  }
}
