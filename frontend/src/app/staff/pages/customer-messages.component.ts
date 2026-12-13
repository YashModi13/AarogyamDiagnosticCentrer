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
        <h2>Customer Auto-Messaging &amp; Dispatch Log</h2>
        <p class="muted">Configure ONE central Business Mobile Number for automatic background WhatsApp &amp; SMS alerts (independent of logged-in staff)</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        @if (api.isAdminOrSuper()) {
          <button type="button" class="btn btn-primary btn-sm" (click)="showConfig.set(!showConfig())">
            ⚙️ {{ showConfig() ? 'Hide' : 'Configure' }} Business Auto-Sender
          </button>
        }
        <select [(ngModel)]="filterChannel" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Messages</option>
          <option value="WA_NOT_SENT">WhatsApp Not Sent</option>
          <option value="WA_SENT">WhatsApp Sent</option>
          <option value="SMS_NOT_SENT">SMS Not Sent</option>
          <option value="SMS_SENT">SMS Sent</option>
          <option value="UNREAD">Mobile Push Unread</option>
          <option value="READ">Read by Customer</option>
        </select>
        <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Search customer, phone, #booking..." style="width:220px" />
        <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
      </div>
    </div>

    @if (api.isAdminOrSuper() && showConfig()) {
      <div class="card config-card">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <h3 style="color:var(--indigo);font-size:1.05rem">🏢 Central Business Mobile Number &amp; Auto-Sender Gateway</h3>
            <small class="muted">Messages send automatically from this Business Number on every booking &amp; status change — staff login is never used.</small>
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
            @if (cfg.whatsappProvider === 'META_CLOUD_API') {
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
              <small class="muted">Select <b>Meta WhatsApp Cloud API</b> or <b>Business WhatsApp Webhook</b> so backend sends silently from your Business Number.</small>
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
            @if (cfg.smsProvider === 'ANDROID_SMS_GATEWAY') {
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
              <small class="muted">Connect a <b>Business Android SIM Gateway</b> (uses your lab SIM free unlimited SMS plan) or <b>Fast2SMS</b> for silent SMS delivery.</small>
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
            <input [(ngModel)]="testPhone" placeholder="Test 10-digit mobile..." style="width:170px" />
            <button type="button" class="btn btn-outline btn-sm" (click)="runTestSend()" [disabled]="testing()">
              {{ testing() ? 'Testing...' : '⚡ Test Business Auto-Send' }}
            </button>
          </div>
        </div>

        @if (testResult()) {
          <div class="test-result">
            <strong>Test Dispatch Result (From Business No: +{{ testResult()!.businessPhone }} → {{ testResult()!.to }}):</strong>
            <div>WhatsApp: <b>{{ testResult()!.whatsapp?.state }}</b> — <small>{{ testResult()!.whatsapp?.detail }}</small></div>
            <div>SMS: <b>{{ testResult()!.sms?.state }}</b> — <small>{{ testResult()!.sms?.detail }}</small></div>
          </div>
        }
      </div>
    }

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
                    ⚡ Auto-Send (Business No)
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
  `,
  styles: [`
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
    .btn-link { background: none; border: 0; padding: 2px 0; color: var(--indigo); font-size: 0.72rem; cursor: pointer; text-decoration: underline; }
    @media (max-width: 900px) { .cfg-split { grid-template-columns: 1fr; } }
  `]
})
export class CustomerMessagesComponent implements OnInit {
  api = inject(AdminApiService);
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  summary = signal<Record<string, any>>({});
  showConfig = signal(false);
  savingCfg = signal(false);
  testing = signal(false);
  cfgMsg = signal('');
  testResult = signal<any | null>(null);

  filterChannel = 'ALL';
  search = '';
  testPhone = '';
  private searchTimer: any;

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
    if (this.api.isAdminOrSuper()) {
      this.api.getMessagingConfig().subscribe(c => {
        this.cfg = { ...this.cfg, ...c, whatsappApiToken: '', smsGatewayToken: '' };
        if (c.whatsappProvider === 'NONE' && c.smsProvider === 'NONE') {
          this.showConfig.set(true);
        }
      });
    }
  }

  load() {
    this.api.customerNotificationsPage(this.limit(), this.offset(), this.filterChannel, this.search).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
      if (res.summary) this.summary.set(res.summary);
    });
  }

  onFilterChange() { this.offset.set(0); this.load(); }
  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.offset.set(0); this.load(); }, 250);
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }

  saveConfig() {
    this.savingCfg.set(true);
    this.cfgMsg.set('');
    this.api.saveMessagingConfig(this.cfg).subscribe({
      next: res => {
        this.cfg = { ...this.cfg, ...res, whatsappApiToken: '', smsGatewayToken: '' };
        this.savingCfg.set(false);
        this.cfgMsg.set('Saved Business Sender Config');
      },
      error: () => this.savingCfg.set(false)
    });
  }

  runTestSend() {
    if (!this.testPhone.trim()) return;
    this.testing.set(true);
    this.testResult.set(null);
    this.api.testMessagingConfig(this.testPhone.trim()).subscribe({
      next: res => { this.testResult.set(res); this.testing.set(false); },
      error: () => this.testing.set(false)
    });
  }

  retryAuto(n: any) {
    this.api.retryNotificationAutoSend(n.id).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
    });
  }

  toggleChannel(n: any, channel: 'WHATSAPP' | 'SMS', sent: boolean) {
    this.api.markNotificationChannelSent(n.id, channel, sent).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
    });
  }

  formatTime(iso?: string): string {
    if (!iso) return '';
    return new Date(iso).toLocaleString();
  }
}
