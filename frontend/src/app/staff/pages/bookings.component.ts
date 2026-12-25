import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-bookings',
  imports: [FormsModule, RouterLink, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>{{ pageTitle() }}</h2>
        <p class="muted">{{ pageSubtitle() }}</p>
        @if (api.session()?.workScope) {
          <span class="pill pill-blue" style="margin-top:4px">{{ api.session()?.workScope }}</span>
        }
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select [(ngModel)]="filterStatus" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Statuses</option>
          @for (s of api.lookupList('BOOKING_STATUS'); track s.id) { <option [value]="s.optionCode">{{ s.optionLabel }}</option> }
        </select>
        <select [(ngModel)]="filterMessage" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Message States</option>
          <option value="WA_NOT_SENT">WhatsApp Not Sent</option>
          <option value="WA_SENT">WhatsApp Sent</option>
          <option value="SMS_NOT_SENT">SMS Not Sent</option>
          <option value="SMS_SENT">SMS Sent</option>
          <option value="UNREAD_ALERT">Push Unread</option>
          <option value="READ_ALERT">Read by Customer</option>
        </select>
        <input [(ngModel)]="search" (ngModelChange)="onSearchChange()" placeholder="Search patient, phone, pincode..." style="width:220px" />
        <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
      </div>
    </div>

    @if (quickAlertBooking()) {
      <div class="quick-alert-bar">
        <div>
          <strong>✅ Status updated for #{{ quickAlertBooking()!.id }} {{ quickAlertBooking()!.patientName }} ({{ quickAlertBooking()!.phone }}) → {{ quickAlertBooking()!.status }}</strong>
          <small style="display:block;color:#166534;margin-top:2px">
            Push Alert: Saved ·
            WhatsApp: <b>{{ deliveryLabel(quickAlertBooking()!.whatsappDeliveryState, quickAlertBooking()!.whatsappSentForCurrentStatus) }}</b> ·
            SMS: <b>{{ deliveryLabel(quickAlertBooking()!.smsDeliveryState, quickAlertBooking()!.smsSentForCurrentStatus) }}</b>
          </small>
          @if (quickAlertBooking()!.whatsappError || quickAlertBooking()!.smsError) {
            <small style="display:block;color:#92400E;margin-top:2px">
              {{ quickAlertBooking()!.whatsappError || quickAlertBooking()!.smsError }}
            </small>
          }
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <button type="button" class="btn btn-primary btn-sm" (click)="retryAutoSend(quickAlertBooking()!)">
            ⚡ Auto-Send (Business No)
          </button>
          @if (api.hasPage('MESSAGES')) {
            <a routerLink="/staff/messages" class="btn btn-outline btn-sm">⚙️ Business Gateway Setup</a>
          }
          <button type="button" class="btn btn-outline btn-sm" (click)="quickAlertBooking.set(null)">✕</button>
        </div>
      </div>
    }

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Patient &amp; Address</th>
            <th>Tests / Promo</th>
            <th>Slot</th>
            <th>Assigned Team</th>
            <th>Notes &amp; Last Updated</th>
            <th>Message Status (User-Wise)</th>
            <th>Status &amp; Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (b of list(); track b.id) {
            <tr>
              <td><b>#{{ b.id }}</b></td>
              <td>
                <strong>{{ b.patientName }}</strong><br>
                <small class="muted">{{ b.phone }} · Pin: <b>{{ b.pincode || '—' }}</b></small><br>
                <small class="muted">{{ b.address || '—' }}</small>
              </td>
              <td>
                {{ b.itemsSummary || (b.itemType + ' #' + b.itemId) }}<br>
                <b>₹{{ b.totalAmount || 0 }}</b> ({{ b.paymentMode }})<br>
                @if (b.promoCode) {
                  <span class="pill pill-green" style="white-space:nowrap">{{ b.promoCode }} (−₹{{ b.discountAmount }})</span>
                }
              </td>
              <td>
                {{ b.preferredDate }}<br>
                <small class="muted">{{ b.timeSlot }} · {{ b.homeCollection ? 'Home' : 'Centre' }} ({{ b.patientCount }}p)</small>
              </td>
              <td style="min-width:190px">
                @if (api.hasAction('ASSIGN_STAFF')) {
                  <div class="assign-stack">
                    <select [ngModel]="b.assignedPhlebotomistId || 0" (ngModelChange)="assign(b.id, { phlebotomistId: +$event })">
                      <option [ngValue]="0">— Phlebotomist —</option>
                      @for (u of staffByRole('PHLEBOTOMIST'); track u.id) {
                        <option [ngValue]="u.id">{{ u.fullName }}</option>
                      }
                    </select>
                    <select [ngModel]="b.assignedTechnicianId || 0" (ngModelChange)="assign(b.id, { technicianId: +$event })">
                      <option [ngValue]="0">— Lab Tech —</option>
                      @for (u of staffByRole('LAB_TECHNICIAN'); track u.id) {
                        <option [ngValue]="u.id">{{ u.fullName }}</option>
                      }
                    </select>
                    <select [ngModel]="b.assignedPathologistId || 0" (ngModelChange)="assign(b.id, { pathologistId: +$event })">
                      <option [ngValue]="0">— Pathologist —</option>
                      @for (u of staffByRole('PATHOLOGIST'); track u.id) {
                        <option [ngValue]="u.id">{{ u.fullName }}</option>
                      }
                    </select>
                  </div>
                } @else {
                  <small class="muted">
                    Phlebo: <b>{{ b.assignedPhlebotomistName || 'Open' }}</b><br>
                    Tech: <b>{{ b.assignedTechnicianName || 'Open' }}</b><br>
                    Patho: <b>{{ b.assignedPathologistName || 'Open' }}</b>
                  </small>
                }
              </td>
              <td style="min-width:190px">
                <input
                  [(ngModel)]="b.staffNotes"
                  (blur)="saveNotes(b)"
                  placeholder="Vial barcode / lab / sign-off note"
                  style="font-size:.78rem;padding:5px 8px;margin-bottom:4px"
                />
                @if (b.updatedBy) {
                  <small class="muted">By: {{ b.updatedBy }}</small>
                }
              </td>
              <td style="min-width:215px">
                <div class="msg-badges">
                  <div class="msg-row">
                    @if (b.whatsappSentForCurrentStatus) {
                      <span class="pill pill-green" [title]="'Sent by ' + (b.whatsappSentBy || 'Staff')">
                        ✅ {{ b.whatsappDeliveryState === 'AUTO_SENT' ? 'WA Auto-Sent' : 'WA Sent' }}
                      </span>
                      <button type="button" class="btn-link" (click)="markSent(b, 'WHATSAPP', false)">Reset</button>
                    } @else if (b.whatsappDeliveryState === 'FAILED') {
                      <span class="pill pill-red" [title]="b.whatsappError || 'Gateway failed'">⚠️ WA Failed</span>
                      <button type="button" class="btn-link" (click)="retryAutoSend(b)">Retry</button>
                    } @else if (b.whatsappDeliveryState === 'NOT_CONFIGURED') {
                      <span class="pill pill-amber" [title]="b.whatsappError || 'Business WhatsApp gateway not connected'">⚙️ WA Setup Needed</span>
                      @if (api.hasPage('MESSAGES')) {
                        <a routerLink="/staff/messages" class="btn-link">Setup</a>
                      }
                    } @else {
                      <span class="pill pill-amber">⏳ WA Not Sent</span>
                      <button type="button" class="btn-link" (click)="markSent(b, 'WHATSAPP', true)">Mark Sent</button>
                    }
                  </div>
                  @if (b.whatsappSentBy && b.whatsappSentForCurrentStatus) {
                    <small class="muted" style="font-size:.69rem">{{ b.whatsappSentBy }}</small>
                  }
                  <div class="msg-row">
                    @if (b.smsSentForCurrentStatus) {
                      <span class="pill pill-green" [title]="'Sent by ' + (b.smsSentBy || 'Staff')">
                        ✅ {{ b.smsDeliveryState === 'AUTO_SENT' ? 'SMS Auto-Sent' : 'SMS Sent' }}
                      </span>
                      <button type="button" class="btn-link" (click)="markSent(b, 'SMS', false)">Reset</button>
                    } @else if (b.smsDeliveryState === 'FAILED') {
                      <span class="pill pill-red" [title]="b.smsError || 'SMS Gateway failed'">⚠️ SMS Failed</span>
                      <button type="button" class="btn-link" (click)="retryAutoSend(b)">Retry</button>
                    } @else if (b.smsDeliveryState === 'NOT_CONFIGURED') {
                      <span class="pill pill-gray" [title]="b.smsError || 'Business SMS gateway not connected'">⚙️ SMS Setup Needed</span>
                    } @else {
                      <span class="pill pill-gray">⏳ SMS Not Sent</span>
                      <button type="button" class="btn-link" (click)="markSent(b, 'SMS', true)">Mark Sent</button>
                    }
                  </div>
                  @if (b.alertCount > 0) {
                    <div class="msg-row">
                      @if (b.latestAlertRead) {
                        <span class="pill pill-blue">👁️ Alert Read ({{ b.alertCount }})</span>
                      } @else {
                        <span class="pill pill-blue">🔔 Push Queued ({{ b.alertCount }})</span>
                      }
                    </div>
                  }
                </div>
              </td>
              <td style="min-width:165px">
                <div style="display:flex;flex-direction:column;gap:6px">
                  <span class="pill" [class]="statusPillClass(b.status)" style="width:fit-content">{{ b.status }}</span>

                  @if (api.hasAction('UPDATE_ANY_STATUS')) {
                    <select [value]="b.status" (change)="updateStatus(b, $any($event.target).value)" style="padding:5px 8px;font-size:.78rem">
                      @for (s of api.lookupList('BOOKING_STATUS'); track s.id) { <option [value]="s.optionCode" [selected]="s.optionCode === b.status">{{ s.optionLabel }}</option> }
                    </select>
                  } @else if (api.role() === 'PHLEBOTOMIST') {
                    @if (b.status === 'PENDING') {
                      <button type="button" class="btn btn-outline btn-sm" (click)="updateStatus(b, 'CONFIRMED')">Confirm Visit</button>
                    }
                    @if (b.status === 'PENDING' || b.status === 'CONFIRMED') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="updateStatus(b, 'SAMPLE_COLLECTED')">✓ Mark Sample Collected</button>
                    }
                  } @else if (api.role() === 'LAB_TECHNICIAN') {
                    @if (b.status === 'SAMPLE_COLLECTED') {
                      <button type="button" class="btn btn-primary btn-sm" (click)="updateStatus(b, 'PROCESSING')">🔬 Mark Lab Processing</button>
                    }
                  } @else if (api.role() === 'PATHOLOGIST') {
                    @if (b.status === 'SAMPLE_COLLECTED' || b.status === 'PROCESSING') {
                      <button type="button" class="btn btn-coral btn-sm" (click)="updateStatus(b, 'REPORT_READY')">✔ Verify &amp; Report Ready</button>
                    }
                  }

                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    <button type="button" class="btn btn-primary btn-sm" (click)="retryAutoSend(b)"
                            title="Automatically send via Business Mobile Number (backend)">
                      ⚡ Auto-Send
                    </button>
                    <a [href]="api.whatsappCustomerUrl(b)" target="_blank" rel="noopener"
                       (click)="markSent(b, 'WHATSAPP', true)" class="btn btn-outline btn-sm"
                       title="Fallback: open WhatsApp Web draft manually">
                      💬
                    </a>
                    <a [href]="api.smsCustomerUrl(b)"
                       (click)="markSent(b, 'SMS', true)" class="btn btn-outline btn-sm"
                       title="Fallback: open SMS app draft manually">
                      📱
                    </a>
                    @if (api.hasAction('DELETE_BOOKING')) {
                      <button type="button" class="btn btn-danger btn-sm" (click)="remove(b.id)">Delete</button>
                    }
                  </div>
                </div>
              </td>
            </tr>
          } @empty { <tr><td colspan="8" class="muted">No matching bookings in queue.</td></tr> }
        </tbody>
      </table>
      <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
    </div>
  `,
  styles: [`
    .assign-stack { display: flex; flex-direction: column; gap: 4px; }
    .assign-stack select { padding: 4px 6px; font-size: 0.76rem; }
    .msg-badges { display: flex; flex-direction: column; gap: 5px; }
    .msg-row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
    .btn-link { background: none; border: 0; padding: 0; color: var(--indigo); font-size: 0.71rem; cursor: pointer; text-decoration: underline; }
    .quick-alert-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: var(--soft-green-bg); border: 1px solid var(--soft-green-border); color: var(--soft-green-text); padding: 12px 16px; border-radius: 10px; margin-bottom: 14px; }
  `]
})
export class BookingsComponent implements OnInit {
  api = inject(AdminApiService);
  list = signal<any[]>([]);
  staff = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  quickAlertBooking = signal<any | null>(null);
  filterStatus = 'ALL';
  filterMessage = 'ALL';
  search = '';
  private searchTimer: any;

  ngOnInit() {
    this.load();
    if (this.api.isAdminOrSuper()) {
      this.api.staffOptions().subscribe(s => this.staff.set(s));
    }
  }

  pageTitle(): string {
    switch (this.api.role()) {
      case 'PHLEBOTOMIST': return 'Phlebotomist Home Sample Collection Queue';
      case 'LAB_TECHNICIAN': return 'Lab Technician Sample Processing Queue';
      case 'PATHOLOGIST': return 'Pathologist Report Verification & Sign-Off';
      default: return 'Bookings, Staff Assignment & Collection Workflow';
    }
  }

  pageSubtitle(): string {
    switch (this.api.role()) {
      case 'PHLEBOTOMIST': return 'Confirm visits and mark barcoded samples as collected at patient doorstep';
      case 'LAB_TECHNICIAN': return 'Process collected samples on automated analyzers and forward to Pathologist';
      case 'PATHOLOGIST': return 'Verify clinical results and sign off final digital reports as REPORT_READY';
      default: return 'Assign Phlebotomist, Lab Technician & Pathologist; every change is logged to Activity Audit Trail';
    }
  }

  staffByRole(role: string): any[] {
    return this.staff().filter(s => s.role === role);
  }

  load() {
    this.api.bookingsPage(this.limit(), this.offset(), this.filterStatus, this.filterMessage, this.search).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onFilterChange() { this.offset.set(0); this.load(); }
  onSearchChange() {
    clearTimeout(this.searchTimer);
    this.searchTimer = setTimeout(() => { this.offset.set(0); this.load(); }, 250);
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }

  assign(id: number, body: { phlebotomistId?: number; technicianId?: number; pathologistId?: number }) {
    this.api.assignBooking(id, body).subscribe(() => this.load());
  }

  updateStatus(b: any, status: string) {
    this.api.updateBookingStatus(b.id, status, b.staffNotes).subscribe({
      next: updated => {
        this.quickAlertBooking.set(updated);
        this.load();
      },
      error: err => alert(err?.error?.message || 'Permission denied for this status transition.')
    });
  }

  markSent(b: any, channel: 'WHATSAPP' | 'SMS', sent: boolean) {
    this.api.markBookingMessageSent(b.id, channel, sent).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
      if (this.quickAlertBooking()?.id === updated.id) {
        this.quickAlertBooking.set(updated);
      }
    });
  }

  retryAutoSend(b: any) {
    this.api.retryBookingAutoSend(b.id).subscribe(updated => {
      this.list.update(items => items.map(it => it.id === updated.id ? updated : it));
      if (this.quickAlertBooking()?.id === updated.id) {
        this.quickAlertBooking.set(updated);
      }
    });
  }

  deliveryLabel(state: string | undefined, isSent: boolean): string {
    if (isSent || state === 'AUTO_SENT') return 'Auto-Sent via Business No';
    if (state === 'FAILED') return 'Failed (Check Gateway)';
    if (state === 'NOT_CONFIGURED') return 'Setup Needed in Business Gateway';
    return 'Pending';
  }

  saveNotes(b: any) {
    this.api.updateBookingStatus(b.id, b.status, b.staffNotes).subscribe();
  }

  remove(id: number) {
    if (confirm(`Delete booking #${id}?`)) this.api.deleteBooking(id).subscribe(() => this.load());
  }

  statusPillClass(status: string): string {
    switch ((status || '').toUpperCase()) {
      case 'REPORT_READY': return 'pill-green';
      case 'SAMPLE_COLLECTED':
      case 'PROCESSING': return 'pill-blue';
      case 'CANCELLED': return 'pill-red';
      default: return 'pill-amber';
    }
  }
}
