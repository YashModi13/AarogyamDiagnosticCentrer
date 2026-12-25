import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute } from '@angular/router';
import { AdminApiService, StaffNotification, UiTheme } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

type ProfileTab = 'profile' | 'theme' | 'notifications' | 'security' | 'activity';

@Component({
  selector: 'app-staff-profile',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div style="display:flex;align-items:center;gap:14px">
        <div class="big-avatar" [style.background]="form.avatarColor || defaults.AVATAR_COLOR">
          {{ initials(form.fullName || api.session()?.fullName || 'U') }}
        </div>
        <div>
          <h2>{{ profile()?.fullName || api.session()?.fullName }}</h2>
          <p class="muted" style="margin:2px 0 0">
            <code>{{ profile()?.username || api.session()?.username }}</code> ·
            <span class="pill pill-blue">{{ profile()?.role || api.session()?.role }}</span>
            @if (profile()?.jobTitle) { · {{ profile()?.jobTitle }} }
          </p>
        </div>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button type="button" class="btn btn-sm" [class.btn-primary]="tab() === 'profile'" [class.btn-outline]="tab() !== 'profile'" (click)="setTab('profile')">👤 Profile</button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="tab() === 'theme'" [class.btn-outline]="tab() !== 'theme'" (click)="setTab('theme')">🎨 Themes</button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="tab() === 'notifications'" [class.btn-outline]="tab() !== 'notifications'" (click)="setTab('notifications')">
          🔔 Notifications ({{ api.staffUnreadCount() }})
        </button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="tab() === 'security'" [class.btn-outline]="tab() !== 'security'" (click)="setTab('security')">🔒 Security</button>
        <button type="button" class="btn btn-sm" [class.btn-primary]="tab() === 'activity'" [class.btn-outline]="tab() !== 'activity'" (click)="setTab('activity')">🕵️ My Activity</button>
      </div>
    </div>

    @if (errorMsg()) {
      <div class="card" style="margin-bottom:16px;border:1px solid var(--soft-red-border);background:var(--soft-red-bg);color:var(--soft-red-text);padding:12px 16px;display:flex;justify-content:space-between;align-items:center">
        <span><strong>Error:</strong> {{ errorMsg() }}</span>
        <button type="button" class="btn btn-outline btn-sm" (click)="errorMsg.set('')">✕</button>
      </div>
    }
    @if (successMsg()) {
      <div class="card" style="margin-bottom:16px;border:1px solid var(--soft-green-border);background:var(--soft-green-bg);color:var(--soft-green-text);padding:12px 16px;display:flex;justify-content:space-between;align-items:center">
        <span><strong>Saved:</strong> {{ successMsg() }}</span>
        <button type="button" class="btn btn-outline btn-sm" (click)="successMsg.set('')">✕</button>
      </div>
    }

    <!-- PROFILE TAB -->
    @if (tab() === 'profile') {
      <div class="card">
        <h3 style="margin:0 0 4px">Personal Profile Details</h3>
        <p class="muted" style="margin:0 0 16px;font-size:.84rem">
          Stored securely in PostgreSQL. Only your own profile can be updated (strictly JWT-scoped).
        </p>

        <div class="form-grid">
          <div>
            <label>Full Name *</label>
            <input [(ngModel)]="form.fullName" maxlength="120" placeholder="Enter your full name" />
          </div>
          <div>
            <label>Phone (WhatsApp)</label>
            <input [(ngModel)]="form.phone" maxlength="20" placeholder="+91 98..." />
          </div>
          <div>
            <label>Job Title / Designation</label>
            <input [(ngModel)]="form.jobTitle" maxlength="100" placeholder="e.g. Lab Operations Lead" />
          </div>
          <div>
            <label>Username / Login Email (read-only)</label>
            <input [value]="profile()?.username || ''" disabled style="opacity:.7" />
          </div>
          <div class="full-col">
            <label>Avatar Color</label>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              @for (c of avatarPalette; track c) {
                <button
                  type="button"
                  class="color-dot"
                  [style.background]="c"
                  [class.selected]="form.avatarColor === c"
                  (click)="form.avatarColor = c"
                  [attr.aria-label]="'Color ' + c"
                ></button>
              }
            </div>
          </div>
          <div class="full-col">
            <label>Short Bio / Notes</label>
            <textarea [(ngModel)]="form.bio" rows="3" maxlength="400" placeholder="Department, shift timings, or contact note..."></textarea>
          </div>
        </div>

        <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
          <button type="button" class="btn btn-primary" (click)="saveProfile()" [disabled]="saving()">
            {{ saving() ? 'Saving...' : 'Save Profile Changes' }}
          </button>
        </div>
      </div>
    }

    <!-- THEMES TAB -->
    @if (tab() === 'theme') {
      <div class="card">
        <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:16px">
          <div>
            <h3 style="margin:0 0 4px">🎨 User-Wise Workspace Themes (Database-Backed)</h3>
            <p class="muted" style="margin:0;font-size:.84rem">
              Select a theme below. It is saved to your user account in <code>admin.admin_user</code> and applies only to you across all staff pages.
            </p>
          </div>
          <span class="pill pill-blue">Active: {{ api.activeTheme()?.themeName || defaults.THEME_NAME }}</span>
        </div>

        <div class="theme-gallery">
          @for (t of api.availableThemes(); track t.themeCode) {
            <button
              type="button"
              class="theme-card"
              [class.active]="t.themeCode === api.activeTheme()?.themeCode"
              (click)="applyTheme(t)"
            >
              <div class="theme-preview" [style.background]="t.bgColor" [style.borderColor]="t.borderColor">
                <div class="tp-sb" [style.background]="t.sidebarBg">
                  <span class="tp-dot" [style.background]="t.sidebarActiveBg"></span>
                  <span class="tp-line" [style.background]="t.sidebarText"></span>
                  <span class="tp-line short" [style.background]="t.sidebarMuted"></span>
                </div>
                <div class="tp-main">
                  <div class="tp-top" [style.background]="t.topbarBg" [style.borderColor]="t.borderColor">
                    <span class="tp-chip" [style.background]="t.primaryMidColor"></span>
                    <span class="tp-chip small" [style.background]="t.accentColor"></span>
                  </div>
                  <div class="tp-cards">
                    <div class="tp-card" [style.background]="t.surfaceColor" [style.borderColor]="t.borderColor"></div>
                    <div class="tp-card" [style.background]="t.surfaceColor" [style.borderColor]="t.borderColor"></div>
                  </div>
                </div>
              </div>
              <div class="theme-card-info">
                <div style="display:flex;justify-content:space-between;align-items:center;gap:6px">
                  <strong>{{ t.themeName }}</strong>
                  <span class="pill" [class.pill-gray]="t.mode === 'LIGHT'" [class.pill-blue]="t.mode === 'DARK'">{{ t.mode }}</span>
                </div>
                <small class="muted">{{ t.description }}</small>
                @if (t.themeCode === api.activeTheme()?.themeCode) {
                  <span class="active-tag">✓ Currently Active</span>
                }
              </div>
            </button>
          }
        </div>
      </div>
    }

    <!-- NOTIFICATIONS TAB -->
    @if (tab() === 'notifications') {
      <div class="card table-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;flex-wrap:wrap;margin-bottom:14px">
          <div>
            <h3 style="margin:0 0 2px">🔔 My Notifications</h3>
            <small class="muted">Scoped strictly to your account ({{ api.staffUnreadCount() }} unread)</small>
          </div>
          <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
            <label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:500;cursor:pointer">
              <input type="checkbox" [(ngModel)]="unreadOnly" (ngModelChange)="onNotifFilter()" />
              <span>Unread only</span>
            </label>
            <button type="button" class="btn btn-outline btn-sm" (click)="markAllRead()" [disabled]="api.staffUnreadCount() === 0">Mark All Read</button>
            <button type="button" class="btn btn-outline btn-sm" (click)="loadNotifications()">↻ Refresh</button>
          </div>
        </div>

        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Category</th>
              <th>Message</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (n of notifications(); track n.id) {
              <tr [style.fontWeight]="n.read ? '400' : '600'">
                <td style="white-space:nowrap"><small class="muted">{{ formatTime(n.createdAt) }}</small></td>
                <td><span class="pill" [class]="severityPill(n.severity)">{{ n.category }}</span></td>
                <td>
                  <strong>{{ n.title }}</strong><br>
                  <small class="muted">{{ n.message }}</small>
                </td>
                <td>
                  <span class="pill" [class.pill-green]="n.read" [class.pill-amber]="!n.read">
                    {{ n.read ? 'Read' : 'Unread' }}
                  </span>
                </td>
                <td style="white-space:nowrap">
                  @if (!n.read) {
                    <button type="button" class="btn btn-outline btn-sm" (click)="markOneRead(n)">Mark Read</button>
                  }
                  <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="removeNotif(n)">Delete</button>
                </td>
              </tr>
            } @empty {
              <tr><td colspan="5" class="muted">No notifications found.</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="notifTotal()" [limit]="notifLimit()" [offset]="notifOffset()" (pageChange)="onNotifPage($event)" />
      </div>
    }

    <!-- SECURITY TAB -->
    @if (tab() === 'security') {
      <div class="two-col">
        <div class="card">
          <h3 style="margin:0 0 4px">🔒 Change Password</h3>
          <p class="muted" style="margin:0 0 14px;font-size:.83rem">
            Passwords use salted PBKDF2-HMAC-SHA256 hashing. Changing your password immediately signs out all other active devices.
          </p>
          <div style="display:flex;flex-direction:column;gap:12px">
            <div>
              <label>Current Password *</label>
              <input [type]="showPass() ? 'text' : 'password'" [(ngModel)]="pw.current" placeholder="Enter current password" />
            </div>
            <div>
              <label>New Password * (min 8 chars, upper + lower + number)</label>
              <input [type]="showPass() ? 'text' : 'password'" [(ngModel)]="pw.next" placeholder="Enter strong new password" />
            </div>
            <div>
              <label>Confirm New Password *</label>
              <input [type]="showPass() ? 'text' : 'password'" [(ngModel)]="pw.confirm" placeholder="Re-enter new password" />
            </div>
            <label style="display:flex;align-items:center;gap:6px;margin:0;font-weight:500;cursor:pointer">
              <input type="checkbox" [checked]="showPass()" (change)="showPass.set(!showPass())" />
              <span>Show passwords</span>
            </label>
            <button type="button" class="btn btn-primary" (click)="savePassword()" [disabled]="savingPw()">
              {{ savingPw() ? 'Updating...' : 'Update Password' }}
            </button>
          </div>
        </div>

        <div class="card">
          <h3 style="margin:0 0 4px">🛡️ Account Access &amp; Security Info</h3>
          <p class="muted" style="margin:0 0 14px;font-size:.83rem">Your live server-verified role &amp; session protection status</p>
          <div style="display:flex;flex-direction:column;gap:10px;font-size:.85rem">
            <div><span class="muted">Role:</span> <b>{{ profile()?.role }}</b> ({{ profile()?.roleTitle }})</div>
            <div>
              <span class="muted">2FA (Email OTP):</span>
              <span class="pill" [class.pill-green]="profile()?.twoFactorEnabled && profile()?.globalTwoFactorEnabled" [class.pill-gray]="!(profile()?.twoFactorEnabled && profile()?.globalTwoFactorEnabled)" style="margin-left:6px">
                {{ (profile()?.twoFactorEnabled && profile()?.globalTwoFactorEnabled) ? 'ENABLED' : 'DISABLED' }}
              </span>
            </div>
            <div><span class="muted">Last Login:</span> <b>{{ formatTime(profile()?.lastLoginAt || '') || '—' }}</b></div>
            <div><span class="muted">Session Expires:</span> <b>{{ formatTime(api.session()?.expiresAt || '') || '—' }}</b></div>
            <div>
              <span class="muted" style="display:block;margin-bottom:4px">Allowed Pages:</span>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                @for (pg of (profile()?.allowedPages || []); track pg) {
                  <span class="pill pill-blue" style="font-size:.7rem">{{ pg }}</span>
                }
              </div>
            </div>
            <div>
              <span class="muted" style="display:block;margin-bottom:4px">Allowed Actions:</span>
              <div style="display:flex;flex-wrap:wrap;gap:4px">
                @for (act of (profile()?.allowedActions || []); track act) {
                  <span class="pill pill-gray" style="font-size:.7rem">{{ act }}</span>
                }
              </div>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- MY ACTIVITY TAB -->
    @if (tab() === 'activity') {
      <div class="card table-wrap">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
          <div>
            <h3 style="margin:0 0 2px">🕵️ My Recent Activity</h3>
            <small class="muted">Strictly shows actions performed by your account</small>
          </div>
          <button type="button" class="btn btn-outline btn-sm" (click)="loadActivity()">↻ Refresh</button>
        </div>
        <table class="data-table">
          <thead>
            <tr><th>Time</th><th>Action</th><th>Entity</th><th>Details</th></tr>
          </thead>
          <tbody>
            @for (a of activity(); track a.id) {
              <tr>
                <td style="white-space:nowrap"><small class="muted">{{ formatTime(a.createdAt) }}</small></td>
                <td><code>{{ a.action }}</code></td>
                <td><span class="pill pill-gray">{{ a.entityType }}{{ a.entityId ? ' #' + a.entityId : '' }}</span></td>
                <td>{{ a.details }}</td>
              </tr>
            } @empty {
              <tr><td colspan="4" class="muted">No activity recorded yet.</td></tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="actTotal()" [limit]="actLimit()" [offset]="actOffset()" (pageChange)="onActPage($event)" />
      </div>
    }
  `,
  styles: [`
    .big-avatar {
      width: 52px; height: 52px; border-radius: 50%; color: #fff; font-size: 1.15rem; font-weight: 800;
      display: flex; align-items: center; justify-content: center; flex-shrink: 0;
      box-shadow: 0 4px 12px rgba(15, 23, 42, 0.16);
    }
    .color-dot {
      width: 30px; height: 30px; border-radius: 50%; border: 2px solid transparent;
      cursor: pointer; transition: transform 0.15s;
    }
    .color-dot:hover { transform: scale(1.1); }
    .color-dot.selected { border-color: var(--text); box-shadow: 0 0 0 3px rgba(78, 71, 181, 0.35); }
    .two-col { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 16px; }
    .theme-gallery { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 14px; }
    .theme-card {
      padding: 12px; border: 2px solid var(--border); border-radius: 12px; background: var(--surface);
      color: var(--text); text-align: left; cursor: pointer; display: flex; flex-direction: column; gap: 10px;
      transition: transform 0.15s, border-color 0.15s;
    }
    .theme-card:hover { transform: translateY(-2px); border-color: var(--indigo-mid); }
    .theme-card.active { border-color: var(--indigo-mid); box-shadow: 0 0 0 3px rgba(78, 71, 181, 0.18); }
    .theme-preview {
      height: 92px; border-radius: 8px; border: 1px solid #E2E8F0; overflow: hidden; display: flex;
    }
    .tp-sb { width: 28%; padding: 10px 6px; display: flex; flex-direction: column; gap: 6px; }
    .tp-dot { width: 100%; height: 12px; border-radius: 4px; }
    .tp-line { width: 90%; height: 5px; border-radius: 3px; opacity: 0.7; }
    .tp-line.short { width: 65%; opacity: 0.45; }
    .tp-main { flex: 1; display: flex; flex-direction: column; }
    .tp-top { height: 22px; border-bottom: 1px solid #E2E8F0; display: flex; align-items: center; justify-content: flex-end; gap: 4px; padding: 0 6px; }
    .tp-chip { width: 22px; height: 8px; border-radius: 999px; }
    .tp-chip.small { width: 12px; }
    .tp-cards { flex: 1; padding: 8px; display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
    .tp-card { border: 1px solid #E2E8F0; border-radius: 6px; }
    .theme-card-info { display: flex; flex-direction: column; gap: 4px; }
    .active-tag { font-size: 0.76rem; font-weight: 800; color: var(--indigo-mid); margin-top: 2px; }
  `]
})
export class StaffProfileComponent implements OnInit {
  api = inject(AdminApiService);
  private route = inject(ActivatedRoute);
  defaults = ADMIN_CONSTANTS.DEFAULTS;
  msgs = ADMIN_CONSTANTS.MESSAGES;

  tab = signal<ProfileTab>('profile');
  profile = signal<any | null>(null);
  saving = signal(false);
  savingPw = signal(false);
  showPass = signal(false);
  errorMsg = signal('');
  successMsg = signal('');

  avatarPalette = [...ADMIN_CONSTANTS.AVATAR_PALETTE];
  form = {
    fullName: '',
    phone: '',
    jobTitle: '',
    bio: '',
    avatarColor: ADMIN_CONSTANTS.DEFAULTS.AVATAR_COLOR as string,
    preferredTheme: ADMIN_CONSTANTS.DEFAULTS.THEME_CODE as string
  };
  pw = { current: '', next: '', confirm: '' };

  notifications = signal<StaffNotification[]>([]);
  notifTotal = signal(0);
  notifLimit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  notifOffset = signal(0);
  unreadOnly = false;

  activity = signal<any[]>([]);
  actTotal = signal(0);
  actLimit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  actOffset = signal(0);

  ngOnInit() {
    this.route.queryParams.subscribe(qp => {
      const t = qp['tab'] as ProfileTab | undefined;
      if (t && ['profile', 'theme', 'notifications', 'security', 'activity'].includes(t)) {
        this.setTab(t);
      }
    });
    this.loadProfile();
    this.api.loadThemes();
  }

  setTab(t: ProfileTab) {
    this.tab.set(t);
    this.errorMsg.set('');
    this.successMsg.set('');
    if (t === 'notifications') this.loadNotifications();
    if (t === 'activity') this.loadActivity();
    if (t === 'theme') this.api.loadThemes();
  }

  loadProfile() {
    this.api.getProfile().subscribe({
      next: p => {
        this.profile.set(p);
        this.form = {
          fullName: p.fullName || '',
          phone: p.phone || '',
          jobTitle: p.jobTitle || '',
          bio: p.bio || '',
          avatarColor: p.avatarColor || this.defaults.AVATAR_COLOR,
          preferredTheme: p.preferredTheme || this.defaults.THEME_CODE
        };
      },
      error: err => this.errorMsg.set(err?.error?.message || this.msgs.PROFILE_LOAD_ERROR)
    });
  }

  saveProfile() {
    this.errorMsg.set('');
    this.successMsg.set('');
    if (!this.form.fullName.trim()) {
      this.errorMsg.set(this.msgs.PROFILE_NAME_REQUIRED);
      return;
    }
    this.saving.set(true);
    this.api.updateProfile({ ...this.form }).subscribe({
      next: p => {
        this.saving.set(false);
        this.profile.set(p);
        this.successMsg.set(this.msgs.PROFILE_SAVED);
        this.api.refreshStaffNotifications();
      },
      error: err => {
        this.saving.set(false);
        this.errorMsg.set(err?.error?.message || this.msgs.PROFILE_SAVE_ERROR);
      }
    });
  }

  applyTheme(t: UiTheme) {
    this.errorMsg.set('');
    this.successMsg.set('');
    this.api.selectTheme(t.themeCode).subscribe({
      next: () => {
        this.form.preferredTheme = t.themeCode;
        this.successMsg.set(`Theme switched to ${t.themeName} and saved to your account.`);
      },
      error: err => this.errorMsg.set(err?.error?.message || this.msgs.THEME_SAVE_ERROR)
    });
  }

  savePassword() {
    this.errorMsg.set('');
    this.successMsg.set('');
    if (!this.pw.current || !this.pw.next) {
      this.errorMsg.set(this.msgs.PW_REQUIRED);
      return;
    }
    if (this.pw.next !== this.pw.confirm) {
      this.errorMsg.set(this.msgs.PW_MISMATCH);
      return;
    }
    this.savingPw.set(true);
    this.api.changePassword(this.pw.current, this.pw.next).subscribe({
      next: () => {
        this.savingPw.set(false);
        this.pw = { current: '', next: '', confirm: '' };
        this.successMsg.set(this.msgs.PW_UPDATED);
        this.api.refreshStaffNotifications();
      },
      error: err => {
        this.savingPw.set(false);
        this.errorMsg.set(err?.error?.message || this.msgs.PW_UPDATE_ERROR);
      }
    });
  }

  loadNotifications() {
    this.api.staffNotificationsPage(this.notifLimit(), this.notifOffset(), this.unreadOnly).subscribe({
      next: res => {
        this.notifications.set(res.items || []);
        this.notifTotal.set(res.total || 0);
        this.api.staffUnreadCount.set(res.unreadCount || 0);
      },
      error: () => {}
    });
  }

  onNotifFilter() { this.notifOffset.set(0); this.loadNotifications(); }
  onNotifPage(e: PageEvent) { this.notifLimit.set(e.limit); this.notifOffset.set(e.offset); this.loadNotifications(); }

  markOneRead(n: StaffNotification) {
    this.api.markStaffNotificationRead(n.id).subscribe(() => this.loadNotifications());
  }

  markAllRead() {
    this.api.markAllStaffNotificationsRead().subscribe(() => this.loadNotifications());
  }

  removeNotif(n: StaffNotification) {
    this.api.deleteStaffNotification(n.id).subscribe(() => this.loadNotifications());
  }

  loadActivity() {
    this.api.myActivityPage(this.actLimit(), this.actOffset()).subscribe({
      next: res => {
        this.activity.set(res.items || []);
        this.actTotal.set(res.total || 0);
      },
      error: () => {}
    });
  }

  onActPage(e: PageEvent) { this.actLimit.set(e.limit); this.actOffset.set(e.offset); this.loadActivity(); }

  severityPill(sev: string): string {
    const key = (sev || '').toUpperCase();
    return ADMIN_CONSTANTS.SEVERITY_PILLS[key] || ADMIN_CONSTANTS.SEVERITY_PILLS['DEFAULT'];
  }

  initials(name: string): string {
    const parts = (name || 'U').trim().split(/\s+/);
    return (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
  }

  formatTime(iso: string): string {
    return iso ? iso.replace('T', ' ').slice(0, 19) : '';
  }
}
