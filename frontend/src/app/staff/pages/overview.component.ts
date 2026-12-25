import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';

interface ChartPoint {
  label: string;
  totalVisits: number;
  samplesCollected: number;
  pendingVisits: number;
  reportsReady: number;
  revenue: number;
}

@Component({
  selector: 'app-overview',
  imports: [RouterLink],
  template: `
    <div class="page-head">
      <div>
        <h2>Dashboard Overview ({{ api.role() }})</h2>
        <p class="muted">Collections, customer visit status, and queue metrics for {{ api.session()?.fullName }}</p>
      </div>

      <div class="filter-controls">
        <div class="seg-pills" role="group" aria-label="Time period filter">
          @for (p of periods; track p.code) {
            <button type="button" [class.active]="period() === p.code" (click)="setPeriod(p.code)">
              {{ p.label }}
            </button>
          }
        </div>

        <div class="seg-pills" role="group" aria-label="Visit mode filter">
          @for (v of visitModes; track v.code) {
            <button type="button" [class.active]="visitType() === v.code" (click)="setVisitType(v.code)">
              {{ v.label }}
            </button>
          }
        </div>

        <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
      </div>
    </div>

    @if (api.session()?.workScope) {
      <div class="role-scope-bar">
        <div>
          <strong>{{ api.session()?.roleTitle || api.role() }}</strong>
          <small style="display:block;color:var(--soft-indigo-text);opacity:0.88">{{ api.session()?.workScope }}</small>
        </div>
        @if (api.hasPage('BOOKINGS')) {
          <a routerLink="/staff/bookings" class="btn btn-primary btn-sm">{{ bookingQueueBtn() }}</a>
        }
      </div>
    }

    @if (data(); as d) {
      <!-- KPI Cards -->
      <div class="kpi-grid">
        <a routerLink="/staff/bookings" class="card kpi">
          <span class="muted">Customer Visits ({{ periodLabel() }})</span>
          <strong>{{ d.totalBookings }}</strong>
          <small class="pill pill-blue">{{ d.homeVisits }} Home · {{ d.centreVisits }} Centre</small>
        </a>

        <a routerLink="/staff/bookings" class="card kpi">
          <span class="muted">Samples Collected</span>
          <strong>{{ d.collectedBookings + d.processingBookings + d.reportReadyBookings }}</strong>
          <small class="pill pill-green">{{ d.collectedBookings }} Collected · {{ d.processingBookings }} Lab</small>
        </a>

        <a routerLink="/staff/bookings" class="card kpi">
          <span class="muted">Pending / Confirmed Visits</span>
          <strong>{{ d.pendingBookings + d.confirmedBookings }}</strong>
          <small class="pill pill-amber">{{ d.pendingBookings }} Pending · {{ d.confirmedBookings }} Confirmed</small>
        </a>

        <a routerLink="/staff/bookings" class="card kpi">
          <span class="muted">Reports Ready</span>
          <strong>{{ d.reportReadyBookings }}</strong>
          <small class="pill pill-green">Collection Value: ₹{{ d.collectionRevenue || 0 }}</small>
        </a>

        @if (api.hasPage('PRESCRIPTIONS')) {
          <a routerLink="/staff/prescriptions" class="card kpi">
            <span class="muted">Prescription Uploads</span>
            <strong>{{ d.totalPrescriptions || 0 }}</strong>
            <small class="pill pill-blue">{{ d.openPrescriptions || 0 }} Received</small>
          </a>
        }

        @if (api.hasPage('INQUIRIES')) {
          <a routerLink="/staff/inquiries" class="card kpi">
            <span class="muted">Callback &amp; Partner Inquiries</span>
            <strong>{{ d.totalInquiries || 0 }}</strong>
            <small class="pill pill-red">{{ d.openInquiries || 0 }} New</small>
          </a>
        }

        @if (api.hasPage('PACKAGES')) {
          <a routerLink="/staff/packages" class="card kpi">
            <span class="muted">Catalog Items</span>
            <strong>{{ (d.totalPackages || 0) + (d.totalTests || 0) }}</strong>
            <small class="pill pill-green">{{ d.totalPackages || 0 }} Pkgs · {{ d.totalTests || 0 }} Tests</small>
          </a>
        }

        @if (api.hasPage('USERS')) {
          <a routerLink="/staff/users" class="card kpi">
            <span class="muted">Staff Accounts</span>
            <strong>{{ d.activeStaffCount || 0 }} / {{ d.totalStaffCount || 0 }}</strong>
            <small class="pill pill-gray">Active Staff</small>
          </a>
        }
      </div>

      <!-- Line Chart + Customer Visit Status Breakdown -->
      <div class="analytics-grid" style="margin-top:20px">
        <div class="card chart-card">
          <div class="chart-head">
            <div>
              <h3>Collections &amp; Customer Visit Status Trend ({{ periodLabel() }})</h3>
              <small class="muted">Hover or click any point on the timeline to inspect collection and visit counts</small>
            </div>

            <div class="legend-toggles">
              <button type="button" [class.off]="!showTotal()" (click)="showTotal.set(!showTotal())">
                <span class="dot" style="background:#2B248C"></span> Total Visits
              </button>
              <button type="button" [class.off]="!showCollected()" (click)="showCollected.set(!showCollected())">
                <span class="dot" style="background:#0B7A75"></span> Samples Collected
              </button>
              <button type="button" [class.off]="!showPending()" (click)="showPending.set(!showPending())">
                <span class="dot" style="background:#D97706"></span> Pending/Confirmed
              </button>
              <button type="button" [class.off]="!showReady()" (click)="showReady.set(!showReady())">
                <span class="dot" style="background:#16A34A"></span> Reports Ready
              </button>
            </div>
          </div>

          <div class="svg-wrap" (mouseleave)="hoveredIdx.set(null)">
            <svg viewBox="0 0 760 270" class="line-svg" role="img" aria-label="Collections and customer visit status line graph">
              <!-- Horizontal Gridlines + Y Labels -->
              @for (tick of yTicks(); track tick.val) {
                <line x1="48" [attr.y1]="tick.y" x2="736" [attr.y2]="tick.y" stroke="#E2E8F0" stroke-dasharray="4 4" />
                <text x="40" [attr.y]="tick.y + 4" text-anchor="end" font-size="11" fill="#64748B">{{ tick.val }}</text>
              }

              <!-- Shaded Area under Total Visits -->
              @if (showTotal() && areaPath()) {
                <path [attr.d]="areaPath()" fill="rgba(43, 36, 140, 0.08)" />
              }

              <!-- Polylines -->
              @if (showTotal()) {
                <polyline [attr.points]="polyPoints('totalVisits')" fill="none" stroke="#2B248C" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" />
              }
              @if (showCollected()) {
                <polyline [attr.points]="polyPoints('samplesCollected')" fill="none" stroke="#0B7A75" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" />
              }
              @if (showPending()) {
                <polyline [attr.points]="polyPoints('pendingVisits')" fill="none" stroke="#D97706" stroke-width="2.4" stroke-dasharray="5 3" stroke-linecap="round" stroke-linejoin="round" />
              }
              @if (showReady()) {
                <polyline [attr.points]="polyPoints('reportsReady')" fill="none" stroke="#16A34A" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" />
              }

              <!-- Data Points & X-axis Labels -->
              @for (pt of series(); track pt.label; let i = $index) {
                <line
                  [attr.x1]="xPos(i)" y1="20" [attr.x2]="xPos(i)" y2="225"
                  [attr.stroke]="hoveredIdx() === i ? '#CBD5E1' : 'transparent'"
                  stroke-width="1"
                />
                @if (showTotal()) {
                  <circle [attr.cx]="xPos(i)" [attr.cy]="yPos(pt.totalVisits)" r="4.5" fill="#2B248C" stroke="#fff" stroke-width="1.5" />
                }
                @if (showCollected()) {
                  <circle [attr.cx]="xPos(i)" [attr.cy]="yPos(pt.samplesCollected)" r="4.5" fill="#0B7A75" stroke="#fff" stroke-width="1.5" />
                }
                @if (showPending()) {
                  <circle [attr.cx]="xPos(i)" [attr.cy]="yPos(pt.pendingVisits)" r="4" fill="#D97706" stroke="#fff" stroke-width="1.5" />
                }
                @if (showReady()) {
                  <circle [attr.cx]="xPos(i)" [attr.cy]="yPos(pt.reportsReady)" r="4" fill="#16A34A" stroke="#fff" stroke-width="1.5" />
                }

                <!-- Invisible wide hit target for smooth hover -->
                <rect
                  [attr.x]="xPos(i) - 24" y="16" width="48" height="215" fill="transparent" style="cursor:pointer"
                  (mouseenter)="hoveredIdx.set(i)" (click)="hoveredIdx.set(i)"
                />

                <text [attr.x]="xPos(i)" y="248" text-anchor="middle" font-size="11" fill="#475569" font-weight="600">
                  {{ pt.label }}
                </text>
              }
            </svg>

            @if (activePoint(); as ap) {
              <div class="point-strip">
                <strong>{{ ap.label }}:</strong>
                <span style="color:#2B248C">● Total Visits: <b>{{ ap.totalVisits }}</b></span>
                <span style="color:#0B7A75">● Samples Collected: <b>{{ ap.samplesCollected }}</b></span>
                <span style="color:#D97706">● Pending/Confirmed: <b>{{ ap.pendingVisits }}</b></span>
                <span style="color:#16A34A">● Reports Ready: <b>{{ ap.reportsReady }}</b></span>
                <span class="muted">Revenue: <b>₹{{ ap.revenue }}</b></span>
              </div>
            }
          </div>
        </div>

        <!-- Customer Visit Status Breakdown -->
        <div class="card status-card">
          <h3>Customer Visit Status</h3>
          <p class="muted" style="margin:2px 0 14px">Breakdown for {{ periodLabel() }} ({{ visitTypeLabel() }})</p>

          <div class="status-bars">
            @for (st of statusRows(); track st.label) {
              <div class="sb-row">
                <div class="sb-top">
                  <span>{{ st.label }}</span>
                  <strong>{{ st.count }} ({{ st.pct }}%)</strong>
                </div>
                <div class="sb-track">
                  <div class="sb-fill" [style.width.%]="st.pct" [style.background]="st.color"></div>
                </div>
              </div>
            }
          </div>

          <div class="visit-split">
            <div><span>🏠 Home Collection</span><strong>{{ d.homeVisits }}</strong></div>
            <div><span>🏥 Centre Visit</span><strong>{{ d.centreVisits }}</strong></div>
          </div>
        </div>
      </div>

      <!-- Recent Queue & Inquiries -->
      <div class="two-col" style="margin-top:20px" [style.grid-template-columns]="api.hasPage('INQUIRIES') ? '1.35fr 1fr' : '1fr'">
        <div class="card">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3>Bookings Queue ({{ periodLabel() }})</h3>
            <a routerLink="/staff/bookings" class="btn btn-outline btn-sm">Open Workspace →</a>
          </div>
          <div class="table-wrap">
            <table class="data-table">
              <thead><tr><th>ID</th><th>Patient</th><th>Items</th><th>Assigned Staff</th><th>Status</th></tr></thead>
              <tbody>
                @for (b of d.recentBookings; track b.id) {
                  <tr>
                    <td><b>#{{ b.id }}</b></td>
                    <td>{{ b.patientName }}<br><small class="muted">{{ b.phone }} · {{ b.pincode || '—' }}</small></td>
                    <td>{{ b.itemsSummary || (b.itemType + ' #' + b.itemId) }}</td>
                    <td>
                      <small class="muted">
                        Phlebo: {{ b.assignedPhlebotomistName || '—' }}<br>
                        Tech: {{ b.assignedTechnicianName || '—' }} · Patho: {{ b.assignedPathologistName || '—' }}
                      </small>
                    </td>
                    <td><span class="pill pill-blue">{{ b.status }}</span></td>
                  </tr>
                } @empty { <tr><td colspan="5" class="muted">No bookings found for this filter.</td></tr> }
              </tbody>
            </table>
          </div>
        </div>

        @if (api.hasPage('INQUIRIES')) {
          <div class="card">
            <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
              <h3>Recent Inquiries ({{ periodLabel() }})</h3>
              <a routerLink="/staff/inquiries" class="btn btn-outline btn-sm">Manage All →</a>
            </div>
            <div class="table-wrap">
              <table class="data-table">
                <thead><tr><th>ID</th><th>Name</th><th>Type</th><th>Status</th></tr></thead>
                <tbody>
                  @for (i of d.recentInquiries; track i.id) {
                    <tr>
                      <td><b>#{{ i.id }}</b></td>
                      <td>{{ i.name }}<br><small class="muted">{{ i.phone }} · {{ i.city || '—' }}</small></td>
                      <td><span class="pill pill-blue">{{ i.inquiryType }}</span></td>
                      <td><span class="pill pill-amber">{{ i.status }}</span></td>
                    </tr>
                  } @empty { <tr><td colspan="4" class="muted">No inquiries in this period.</td></tr> }
                </tbody>
              </table>
            </div>
          </div>
        }
      </div>
    }
  `,
  styles: [`
    .filter-controls { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .seg-pills {
      display: inline-flex;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 3px;
      gap: 2px;
    }
    .seg-pills button {
      border: 0;
      background: transparent;
      padding: 5px 12px;
      border-radius: 999px;
      font-size: 0.78rem;
      font-weight: 600;
      color: var(--muted);
      cursor: pointer;
    }
    .seg-pills button.active { background: var(--indigo); color: #fff; }

    .kpi-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(205px, 1fr)); gap: 14px; }
    .role-scope-bar { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; background: var(--soft-indigo-bg); border: 1px solid var(--soft-indigo-border); color: var(--soft-indigo-text); padding: 11px 16px; border-radius: 10px; margin-bottom: 16px; }
    .kpi { display: flex; flex-direction: column; gap: 6px; transition: transform 0.15s; }
    .kpi:hover { transform: translateY(-2px); border-color: var(--indigo-mid); }
    .kpi strong { font-size: 1.75rem; color: var(--indigo); }
    .kpi small { width: fit-content; }

    .analytics-grid { display: grid; grid-template-columns: 1.8fr 1fr; gap: 16px; align-items: stretch; }
    .chart-card { display: flex; flex-direction: column; gap: 12px; }
    .chart-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; flex-wrap: wrap; }
    .legend-toggles { display: flex; gap: 8px; flex-wrap: wrap; }
    .legend-toggles button {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1px solid var(--border);
      background: var(--surface-alt);
      color: var(--text);
      border-radius: 999px;
      padding: 4px 10px;
      font-size: 0.75rem;
      font-weight: 600;
      cursor: pointer;
    }
    .legend-toggles button.off { opacity: 0.42; text-decoration: line-through; }
    .dot { width: 9px; height: 9px; border-radius: 50%; display: inline-block; }
    .svg-wrap { width: 100%; }
    .line-svg { width: 100%; height: auto; display: block; overflow: visible; }
    .point-strip {
      margin-top: 8px;
      background: var(--surface-alt);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 8px 12px;
      display: flex;
      gap: 14px;
      flex-wrap: wrap;
      font-size: 0.8rem;
      align-items: center;
    }

    .status-bars { display: flex; flex-direction: column; gap: 11px; }
    .sb-top { display: flex; justify-content: space-between; font-size: 0.82rem; margin-bottom: 4px; }
    .sb-track { height: 8px; background: var(--border); border-radius: 999px; overflow: hidden; }
    .sb-fill { height: 100%; border-radius: 999px; transition: width 0.25s ease; }
    .visit-split {
      margin-top: 18px;
      padding-top: 12px;
      border-top: 1px dashed var(--border);
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
    }
    .visit-split div { background: var(--surface-alt); border: 1px solid var(--border); border-radius: 10px; padding: 10px; display: flex; flex-direction: column; gap: 2px; font-size: 0.8rem; color: var(--text); }
    .visit-split strong { font-size: 1.2rem; color: var(--indigo); }

    .two-col { display: grid; gap: 16px; }
    @media (max-width: 1080px) {
      .analytics-grid { grid-template-columns: 1fr; }
      .two-col { grid-template-columns: 1fr !important; }
    }
  `]
})
export class OverviewComponent implements OnInit {
  api = inject(AdminApiService);
  data = signal<any | null>(null);

  period = signal<'TODAY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'ALL'>('ALL');
  visitType = signal<'ALL' | 'HOME' | 'CENTRE'>('ALL');

  periods: { code: 'TODAY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'ALL'; label: string }[] = [
    { code: 'TODAY', label: 'Today' },
    { code: 'WEEKLY', label: 'Weekly' },
    { code: 'MONTHLY', label: 'Monthly' },
    { code: 'YEARLY', label: 'Yearly' },
    { code: 'ALL', label: 'All' }
  ];
  visitModes: { code: 'ALL' | 'HOME' | 'CENTRE'; label: string }[] = [
    { code: 'ALL', label: 'All Visits' },
    { code: 'HOME', label: 'Home' },
    { code: 'CENTRE', label: 'Centre' }
  ];

  showTotal = signal(true);
  showCollected = signal(true);
  showPending = signal(true);
  showReady = signal(true);
  hoveredIdx = signal<number | null>(null);

  series = computed<ChartPoint[]>(() => this.data()?.chartSeries || []);

  maxY = computed(() => {
    const pts = this.series();
    let m = 4;
    for (const p of pts) {
      m = Math.max(m, p.totalVisits, p.samplesCollected, p.pendingVisits, p.reportsReady);
    }
    return Math.ceil(m / 4) * 4;
  });

  yTicks = computed(() => {
    const max = this.maxY();
    const step = max / 4;
    const out: { val: number; y: number }[] = [];
    for (let i = 0; i <= 4; i++) {
      const val = Math.round(step * i);
      out.push({ val, y: this.yPos(val) });
    }
    return out;
  });

  activePoint = computed(() => {
    const pts = this.series();
    if (pts.length === 0) return null;
    const idx = this.hoveredIdx();
    if (idx !== null && pts[idx]) return pts[idx];
    return pts[pts.length - 1];
  });

  statusRows = computed(() => {
    const d = this.data();
    if (!d) return [];
    const total = Math.max(1, Number(d.totalBookings || 0));
    const rows = [
      { label: 'Pending Visit', count: Number(d.pendingBookings || 0), color: '#F59E0B' },
      { label: 'Confirmed Slot', count: Number(d.confirmedBookings || 0), color: '#3B82F6' },
      { label: 'Sample Collected', count: Number(d.collectedBookings || 0), color: '#0B7A75' },
      { label: 'Lab Processing', count: Number(d.processingBookings || 0), color: '#6366F1' },
      { label: 'Report Ready', count: Number(d.reportReadyBookings || 0), color: '#16A34A' },
      { label: 'Cancelled', count: Number(d.cancelledBookings || 0), color: '#EF4444' }
    ];
    return rows.map(r => ({ ...r, pct: d.totalBookings ? Math.round((r.count / total) * 100) : 0 }));
  });

  ngOnInit() { this.load(); }

  setPeriod(p: 'TODAY' | 'WEEKLY' | 'MONTHLY' | 'YEARLY' | 'ALL') {
    this.period.set(p);
    this.hoveredIdx.set(null);
    this.load();
  }

  setVisitType(v: 'ALL' | 'HOME' | 'CENTRE') {
    this.visitType.set(v);
    this.load();
  }

  periodLabel(): string {
    return this.periods.find(p => p.code === this.period())?.label || 'All';
  }

  visitTypeLabel(): string {
    return this.visitModes.find(v => v.code === this.visitType())?.label || 'All Visits';
  }

  load() {
    this.api.overview(this.period(), this.visitType()).subscribe(res => this.data.set(res));
  }

  xPos(index: number): number {
    const n = this.series().length;
    if (n <= 1) return 392;
    return 64 + (index * (718 - 64)) / (n - 1);
  }

  yPos(val: number): number {
    const max = this.maxY() || 1;
    return 222 - (val / max) * (222 - 26);
  }

  polyPoints(field: 'totalVisits' | 'samplesCollected' | 'pendingVisits' | 'reportsReady'): string {
    return this.series()
      .map((pt, i) => `${this.xPos(i).toFixed(1)},${this.yPos(pt[field]).toFixed(1)}`)
      .join(' ');
  }

  areaPath(): string {
    const pts = this.series();
    if (pts.length === 0) return '';
    const line = pts.map((pt, i) => `${this.xPos(i).toFixed(1)},${this.yPos(pt.totalVisits).toFixed(1)}`).join(' L ');
    const lastX = this.xPos(pts.length - 1).toFixed(1);
    const firstX = this.xPos(0).toFixed(1);
    return `M ${firstX},222 L ${line} L ${lastX},222 Z`;
  }

  bookingQueueBtn(): string {
    switch (this.api.role()) {
      case 'PHLEBOTOMIST': return 'Open My Sample Collections →';
      case 'LAB_TECHNICIAN': return 'Open Lab Processing Queue →';
      case 'PATHOLOGIST': return 'Open Report Sign-Off Queue →';
      default: return 'Open Bookings & Assignments →';
    }
  }
}
