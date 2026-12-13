import { Component, OnInit, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, BookingTracking } from '../core/api.service';
import { CurrencyService } from '../core/currency.service';
import { SiteConfigService } from '../core/site-config.service';
import { NotificationService } from '../core/notification.service';
import { APP_CONSTANTS } from '../core/constant';

@Component({
  selector: 'app-reports',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Track Booking &amp; Digital Reports</h1>
        <p>Check live phlebotomist slot status, sample processing stage, and report readiness</p>
      </div>
    </div>

    <div class="container" style="padding:32px 20px;max-width:780px">
      <div class="card">
        <h3 style="margin:0 0 6px;color:var(--indigo)">Enter Booking Details</h3>
        <p class="muted" style="margin:0 0 16px">Use the Booking ID and 10-digit mobile number provided during booking.</p>

        <div class="track-form">
          <div>
            <label>Booking ID *</label>
            <input [(ngModel)]="bookingId" type="number" placeholder="e.g. 1" />
          </div>
          <div>
            <label>Registered Mobile Number *</label>
            <input [(ngModel)]="phone" maxlength="10" placeholder="10-digit Mobile Number" />
          </div>
          <button type="button" class="btn btn-coral" [disabled]="busy()" (click)="lookup()">
            {{ busy() ? 'Checking...' : 'Track Status' }}
          </button>
        </div>

        @if (error()) { <span class="error" style="margin-top:10px">{{ error() }}</span> }
      </div>

      @if (result()) {
        <div class="card" style="margin-top:20px">
          <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:10px">
            <div>
              <span class="badge badge-indigo">Booking #{{ result()!.bookingId }}</span>
              <h3 style="margin:6px 0 2px;color:var(--navy)">{{ result()!.patientName }}</h3>
              <small class="muted">{{ result()!.itemsSummary }}</small>
            </div>
            <span class="status-pill">{{ result()!.status }}</span>
          </div>

          <!-- 4-Stage Visual Progress Bar -->
          <div class="progress-steps">
            <div class="ps-item done">
              <span>1</span>
              <strong>Booking Received</strong>
              <small>Slot Confirmed</small>
            </div>
            <div class="ps-item" [class.done]="stageIndex(result()!.status) >= 2">
              <span>2</span>
              <strong>Phlebotomist Visit</strong>
              <small>{{ result()!.preferredDate }} · {{ result()!.timeSlot }}</small>
            </div>
            <div class="ps-item" [class.done]="stageIndex(result()!.status) >= 3">
              <span>3</span>
              <strong>NABL Lab Analysis</strong>
              <small>Barcoded Processing</small>
            </div>
            <div class="ps-item" [class.done]="stageIndex(result()!.status) >= 4">
              <span>4</span>
              <strong>Digital Report Ready</strong>
              <small>Email &amp; WhatsApp PDF</small>
            </div>
          </div>

          <div class="detail-grid">
            <div><span>Collection Type</span><strong>{{ result()!.homeCollection ? 'Free Home Collection' : 'Centre Visit' }}</strong></div>
            <div><span>Pincode</span><strong>{{ result()!.pincode || '—' }}</strong></div>
            <div><span>Patients</span><strong>{{ result()!.patientCount }}</strong></div>
            <div><span>Amount ({{ result()!.paymentMode }})</span><strong>{{ result()!.totalAmount ? curr.format(result()!.totalAmount) : 'Pay at Collection' }}</strong></div>
          </div>
        </div>
      } @else {
        <div class="card info-help" style="margin-top:20px">
          <h4>Need help locating your report?</h4>
          <p class="muted">
            Digital reports are automatically dispatched to your registered Email and WhatsApp as soon as our MD Pathologist signs off (typically within 12–24 hours of sample collection). For urgent report copies, call <b>{{ site.setting('phoneDisplay') }}</b>.
          </p>
          <a routerLink="/book" class="btn btn-outline-indigo btn-sm" style="width:fit-content">Book a New Test →</a>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .track-form { display: grid; grid-template-columns: 1fr 1.2fr auto; gap: 12px; align-items: end; }
    .status-pill { background: #ECFDF5; color: #065F46; border: 1px solid #A7F3D0; font-weight: 800; padding: 6px 14px; border-radius: 999px; font-size: 0.85rem; }
    .progress-steps { display: grid; grid-template-columns: repeat(4, 1fr); gap: 10px; margin: 22px 0; }
    .ps-item { background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 12px; text-align: center; opacity: 0.6; display: flex; flex-direction: column; gap: 3px; }
    .ps-item.done { opacity: 1; background: #F0FDF4; border-color: #86EFAC; }
    .ps-item span { width: 28px; height: 28px; border-radius: 50%; background: var(--indigo); color: #fff; font-weight: 700; display: flex; align-items: center; justify-content: center; margin: 0 auto 4px; font-size: 0.82rem; }
    .ps-item.done span { background: #059669; }
    .ps-item strong { font-size: 0.84rem; color: var(--navy); }
    .ps-item small { font-size: 0.74rem; color: var(--muted); }
    .detail-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 12px; border-top: 1px solid var(--border); padding-top: 14px; }
    .detail-grid div { display: flex; flex-direction: column; }
    .detail-grid span { font-size: 0.76rem; color: var(--muted); }
    .info-help h4 { margin: 0 0 6px; color: var(--navy); }
    @media (max-width: 720px) {
      .track-form { grid-template-columns: 1fr; }
      .progress-steps { grid-template-columns: 1fr 1fr; }
    }
  `]
})
export class ReportsComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  curr = inject(CurrencyService);
  site = inject(SiteConfigService);
  notif = inject(NotificationService);

  bookingId = '';
  phone = '';
  busy = signal(false);
  error = signal('');
  result = signal<BookingTracking | null>(null);

  ngOnInit() {
    this.route.queryParamMap.subscribe(pm => {
      const id = pm.get('bookingId');
      if (id) this.bookingId = id;
    });
  }

  lookup() {
    const id = Number(this.bookingId);
    const ph = this.phone.trim();
    if (!id || id < 1) { this.error.set('Please enter a valid Booking ID.'); return; }
    if (!APP_CONSTANTS.REGEX.MOBILE_10.test(ph)) { this.error.set('Please enter your 10-digit registered mobile number.'); return; }

    this.error.set('');
    this.busy.set(true);
    this.notif.setCustomerPhone(ph);
    this.api.trackBooking(id, ph).subscribe({
      next: res => { this.result.set(res); this.busy.set(false); },
      error: err => {
        this.result.set(null);
        this.error.set(err?.error?.message || 'Booking not found for this Booking ID and mobile number.');
        this.busy.set(false);
      }
    });
  }

  stageIndex(status: string): number {
    switch (status?.toUpperCase()) {
      case 'CONFIRMED': return 2;
      case 'SAMPLE_COLLECTED':
      case 'PROCESSING': return 3;
      case 'REPORT_READY':
      case 'COMPLETED': return 4;
      default: return 1;
    }
  }
}
