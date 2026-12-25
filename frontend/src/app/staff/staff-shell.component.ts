import { Component, OnDestroy, OnInit, computed, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApiService, StaffNotification, UiTheme } from './core/admin-api.service';
import { ADMIN_CONSTANTS } from '../core/constant';

@Component({
  selector: 'app-staff-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (api.session()) {
      <div
        class="admin-shell"
        [attr.data-theme-mode]="api.activeTheme()?.mode || defaults.THEME_MODE"
        [style]="themeCssVars()"
        (click)="closePopovers()"
      >
        <aside class="sidebar" [class.open]="sidebarOpen()">
          <div class="sb-brand">
            <strong>AAROGYAM</strong>
            <span>{{ roleTitle() }}</span>
          </div>

          <nav class="sb-nav" (click)="sidebarOpen.set(false)">
            <div class="sb-group">Workspace</div>
            @if (api.hasPage('OVERVIEW')) {
              <a routerLink="/staff" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: true }">📊 Dashboard Overview</a>
            }
            @if (api.hasPage('BOOKINGS')) {
              <a routerLink="/staff/bookings" routerLinkActive="active">{{ bookingNavLabel() }}</a>
            }
            @if (api.hasPage('MESSAGES')) {
              <a routerLink="/staff/messages" routerLinkActive="active">📨 Customer Messages &amp; Alerts</a>
            }
            @if (api.hasPage('PRESCRIPTIONS')) {
              <a routerLink="/staff/prescriptions" routerLinkActive="active">📄 Prescription Uploads</a>
            }
            @if (api.hasPage('INQUIRIES')) {
              <a routerLink="/staff/inquiries" routerLinkActive="active">💬 Callback &amp; Partner Inquiries</a>
            }

            @if (api.hasPage('PACKAGES') || api.hasPage('TESTS') || api.hasPage('CATEGORIES') || api.hasPage('OFFERS')) {
              <div class="sb-group">Catalog (catalog schema)</div>
              @if (api.hasPage('PACKAGES')) { <a routerLink="/staff/packages" routerLinkActive="active">🩺 Health Packages</a> }
              @if (api.hasPage('TESTS')) { <a routerLink="/staff/tests" routerLinkActive="active">🧪 Individual Lab Tests</a> }
              @if (api.hasPage('CATEGORIES')) { <a routerLink="/staff/categories" routerLinkActive="active">🗂️ Categories (Pkg &amp; Test)</a> }
              @if (api.hasPage('OFFERS')) { <a routerLink="/staff/offers" routerLinkActive="active">🏷️ Promo Offers &amp; Coupons</a> }
            }

            @if (api.hasPage('CMS_SECTIONS') || api.hasPage('CMS_SETTINGS') || api.hasPage('CMS_CONTENT')) {
              <div class="sb-group">Website CMS (cms schema)</div>
              @if (api.hasPage('CMS_SECTIONS')) { <a routerLink="/staff/cms/sections" routerLinkActive="active">🧩 Sections Order &amp; Hero Slides</a> }
              @if (api.hasPage('CMS_SETTINGS')) { <a routerLink="/staff/cms/settings" routerLinkActive="active">⚙️ Site Settings &amp; Nav Links</a> }
              @if (api.hasPage('CMS_CONTENT')) { <a routerLink="/staff/cms/content" routerLinkActive="active">📝 Metrics, Steps, FAQs &amp; Cities</a> }
            }

            @if (api.hasPage('USERS') || api.hasPage('AUDIT_LOGS') || api.hasPage('DB_BACKUP')) {
              <div class="sb-group">Super Admin Controls</div>
              @if (api.hasPage('USERS')) { <a routerLink="/staff/users" routerLinkActive="active">👥 Staff Users &amp; Roles</a> }
              @if (api.hasPage('AUDIT_LOGS')) { <a routerLink="/staff/audit-logs" routerLinkActive="active">🕵️ Activity Audit Trail</a> }
              @if (api.hasPage('DB_BACKUP')) { <a routerLink="/staff/database" routerLinkActive="active">🗄️ Database Export &amp; Import</a> }
            }

            <div class="sb-group">My Account</div>
            <a routerLink="/staff/profile" routerLinkActive="active">👤 My Profile &amp; Theme</a>
          </nav>
        </aside>

        <div class="main-col">
          <header class="topbar" (click)="$event.stopPropagation()">
            <div style="display:flex;align-items:center;gap:10px">
              <button type="button" class="btn btn-outline btn-sm menu-btn" (click)="sidebarOpen.set(!sidebarOpen())">☰</button>
              <strong class="topbar-title">Aarogyam Staff &amp; Operations Portal</strong>
            </div>

            <div class="topbar-actions">
              <a routerLink="/" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
                View Public Website ↗
              </a>

              <!-- Theme Picker -->
              <div class="popover-anchor">
                <button
                  type="button"
                  class="icon-btn"
                  (click)="toggleThemeMenu()"
                  title="Switch Personal Theme (Saved to DB)"
                  aria-label="Switch Theme"
                >
                  <span class="swatch-dot" [style.background]="api.activeTheme()?.sidebarActiveBg || defaults.AVATAR_COLOR"></span>
                  <span class="hide-sm">Theme</span>
                </button>
                @if (themeMenuOpen()) {
                  <div class="popover-card theme-popover">
                    <div class="pop-head">
                      <strong>My Workspace Theme</strong>
                      <small>Saved per user</small>
                    </div>
                    <div class="theme-list">
                      @for (t of api.availableThemes(); track t.themeCode) {
                        <button
                          type="button"
                          class="theme-option"
                          [class.selected]="t.themeCode === api.activeTheme()?.themeCode"
                          (click)="pickTheme(t)"
                        >
                          <span class="mini-swatch" [style.background]="t.sidebarBg">
                            <span [style.background]="t.sidebarActiveBg"></span>
                            <span [style.background]="t.accentColor"></span>
                          </span>
                          <span class="theme-meta">
                            <strong>{{ t.themeName }}</strong>
                            <small>{{ t.mode }}</small>
                          </span>
                          @if (t.themeCode === api.activeTheme()?.themeCode) {
                            <span class="theme-check">✓</span>
                          }
                        </button>
                      }
                    </div>
                    <a routerLink="/staff/profile" [queryParams]="{ tab: 'theme' }" class="pop-foot" (click)="closePopovers()">
                      Preview all themes in Profile →
                    </a>
                  </div>
                }
              </div>

              <!-- Notification Bell -->
              <div class="popover-anchor">
                <button
                  type="button"
                  class="icon-btn bell-btn"
                  (click)="toggleNotifMenu()"
                  title="My Notifications"
                  aria-label="Notifications"
                >
                  <span>🔔</span>
                  @if (api.staffUnreadCount() > 0) {
                    <span class="unread-badge">{{ api.staffUnreadCount() > 99 ? '99+' : api.staffUnreadCount() }}</span>
                  }
                </button>
                @if (notifMenuOpen()) {
                  <div class="popover-card notif-popover">
                    <div class="pop-head">
                      <strong>Notifications ({{ api.staffUnreadCount() }} unread)</strong>
                      @if (api.staffUnreadCount() > 0) {
                        <button type="button" class="link-btn" (click)="markAllRead()">Mark all read</button>
                      }
                    </div>
                    <div class="notif-list">
                      @for (n of api.recentStaffNotifications().slice(0, 8); track n.id) {
                        <div class="notif-item" [class.unread]="!n.read">
                          <div class="notif-body" (click)="markRead(n)">
                            <div style="display:flex;justify-content:space-between;gap:6px">
                              <strong>{{ n.title }}</strong>
                              <span class="pill" [class]="severityPill(n.severity)" style="font-size:.64rem">{{ n.category }}</span>
                            </div>
                            <p>{{ n.message }}</p>
                            <small>{{ formatTime(n.createdAt) }}</small>
                          </div>
                          <button type="button" class="notif-del" title="Dismiss" (click)="deleteNotif(n)">✕</button>
                        </div>
                      } @empty {
                        <div class="notif-empty">{{ msgs.NOTIFICATIONS_EMPTY }}</div>
                      }
                    </div>
                    <a routerLink="/staff/profile" [queryParams]="{ tab: 'notifications' }" class="pop-foot" (click)="closePopovers()">
                      View all notifications →
                    </a>
                  </div>
                }
              </div>

              <!-- User Profile Chip -->
              <a routerLink="/staff/profile" class="user-profile-chip" title="Open My Profile">
                <span class="avatar-circle" [style.background]="api.session()!.avatarColor || defaults.AVATAR_COLOR">
                  {{ initials(api.session()!.fullName) }}
                </span>
                <span class="user-chip-text">
                  <strong>{{ api.session()!.fullName }}</strong>
                  <small>{{ api.session()!.role }}</small>
                </span>
              </a>

              <button type="button" class="btn btn-coral btn-sm" (click)="logout()">Logout</button>
            </div>
          </header>

          <main class="content-area">
            <router-outlet />
          </main>
        </div>
      </div>
    }
  `,
  styles: [`
    .admin-shell { display: flex; min-height: 100vh; background: var(--bg); color: var(--text); transition: background 0.2s, color 0.2s; }
    .sidebar {
      width: 268px;
      background: var(--sidebar, #0F172A);
      color: var(--sb-text, #E2E8F0);
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      padding: 18px 12px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
      transition: background 0.2s;
    }
    .sb-brand {
      padding: 8px 12px 16px;
      border-bottom: 1px solid rgba(255,255,255,0.12);
      display: flex;
      flex-direction: column;
    }
    .sb-brand strong { font-size: 1.15rem; color: #fff; letter-spacing: 0.04em; }
    .sb-brand span { font-size: 0.66rem; color: var(--coral, #F87171); font-weight: 700; letter-spacing: 0.1em; }
    .sb-group { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.08em; color: var(--sb-muted, #94A3B8); font-weight: 700; padding: 16px 10px 6px; }
    .sb-nav { display: flex; flex-direction: column; gap: 3px; }
    .sb-nav a {
      padding: 9px 12px;
      border-radius: 8px;
      font-size: 0.86rem;
      font-weight: 500;
      color: var(--sb-text, #CBD5E1);
      transition: background 0.15s, color 0.15s;
    }
    .sb-nav a:hover { background: rgba(255,255,255,0.09); color: #fff; }
    .sb-nav a.active { background: var(--sb-active-bg, var(--indigo-mid)); color: var(--sb-active-text, #fff); font-weight: 700; }

    .main-col { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .topbar {
      background: var(--topbar-bg, #fff);
      border-bottom: 1px solid var(--border);
      padding: 10px 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 50;
      transition: background 0.2s;
    }
    .topbar-title { font-size: 0.95rem; color: var(--text); }
    .topbar-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
    .popover-anchor { position: relative; }
    .icon-btn {
      display: inline-flex; align-items: center; gap: 6px;
      padding: 6px 10px; border-radius: 8px; border: 1px solid var(--border);
      background: var(--surface); color: var(--text); font-size: 0.8rem; font-weight: 600;
      cursor: pointer; transition: background 0.15s;
    }
    .icon-btn:hover { background: var(--table-hover-bg, #F8FAFC); }
    .swatch-dot { width: 12px; height: 12px; border-radius: 50%; border: 1px solid rgba(0,0,0,0.15); }
    .bell-btn { position: relative; padding: 6px 9px; font-size: 0.95rem; }
    .unread-badge {
      position: absolute; top: -5px; right: -5px; min-width: 18px; height: 18px; padding: 0 4px;
      border-radius: 999px; background: var(--coral, #E53935); color: #fff;
      font-size: 0.66rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center;
    }
    .popover-card {
      position: absolute; top: calc(100% + 8px); right: 0;
      background: var(--surface); border: 1px solid var(--border); border-radius: 12px;
      box-shadow: 0 18px 40px rgba(15, 23, 42, 0.22); z-index: 80; overflow: hidden;
    }
    .theme-popover { width: 280px; }
    .notif-popover { width: 350px; max-width: calc(100vw - 24px); }
    .pop-head {
      padding: 11px 14px; border-bottom: 1px solid var(--border);
      display: flex; justify-content: space-between; align-items: center; font-size: 0.82rem;
    }
    .pop-head small { color: var(--muted); }
    .pop-foot {
      display: block; text-align: center; padding: 10px 14px; font-size: 0.78rem; font-weight: 700;
      color: var(--indigo-mid); border-top: 1px solid var(--border); background: var(--table-head-bg, #F8FAFC);
    }
    .theme-list { padding: 8px; display: flex; flex-direction: column; gap: 4px; max-height: 300px; overflow-y: auto; }
    .theme-option {
      display: flex; align-items: center; gap: 10px; padding: 8px 10px; width: 100%;
      border: 1px solid transparent; border-radius: 8px; background: transparent;
      color: var(--text); cursor: pointer; text-align: left;
    }
    .theme-option:hover { background: var(--table-hover-bg, #F8FAFC); }
    .theme-option.selected { border-color: var(--indigo-mid); background: rgba(78, 71, 181, 0.08); }
    .mini-swatch {
      width: 34px; height: 22px; border-radius: 6px; display: flex; align-items: flex-end;
      justify-content: flex-end; gap: 2px; padding: 3px; border: 1px solid rgba(0,0,0,0.12); flex-shrink: 0;
    }
    .mini-swatch span { width: 8px; height: 8px; border-radius: 50%; }
    .theme-meta { display: flex; flex-direction: column; flex: 1; line-height: 1.2; }
    .theme-meta strong { font-size: 0.8rem; }
    .theme-meta small { font-size: 0.68rem; color: var(--muted); }
    .theme-check { color: var(--indigo-mid); font-weight: 800; }

    .link-btn { background: transparent; border: 0; color: var(--indigo-mid); font-size: 0.76rem; font-weight: 700; cursor: pointer; padding: 0; }
    .notif-list { max-height: 320px; overflow-y: auto; }
    .notif-item {
      display: flex; align-items: flex-start; gap: 8px; padding: 10px 14px;
      border-bottom: 1px solid var(--border);
    }
    .notif-item.unread { background: rgba(78, 71, 181, 0.07); }
    .notif-body { flex: 1; cursor: pointer; min-width: 0; }
    .notif-body strong { font-size: 0.8rem; display: block; color: var(--text); }
    .notif-body p { margin: 2px 0; font-size: 0.76rem; color: var(--muted); line-height: 1.3; }
    .notif-body small { font-size: 0.69rem; color: var(--muted); }
    .notif-del { background: transparent; border: 0; color: var(--muted); cursor: pointer; font-size: 0.8rem; padding: 2px 4px; }
    .notif-empty { padding: 22px 14px; text-align: center; font-size: 0.8rem; color: var(--muted); }

    .user-profile-chip {
      display: inline-flex; align-items: center; gap: 8px;
      padding: 4px 10px 4px 5px; border-radius: 999px; border: 1px solid var(--border);
      background: var(--surface); color: var(--text); transition: border-color 0.15s;
    }
    .user-profile-chip:hover { border-color: var(--indigo-mid); }
    .avatar-circle {
      width: 28px; height: 28px; border-radius: 50%; color: #fff;
      font-size: 0.72rem; font-weight: 800; display: inline-flex; align-items: center; justify-content: center;
    }
    .user-chip-text { display: flex; flex-direction: column; line-height: 1.1; }
    .user-chip-text strong { font-size: 0.76rem; }
    .user-chip-text small { font-size: 0.64rem; color: var(--muted); }

    .content-area { padding: 22px; flex: 1; }
    .menu-btn { display: none; }

    @media (max-width: 960px) {
      .sidebar { position: fixed; left: -280px; z-index: 80; transition: left 0.2s; }
      .sidebar.open { left: 0; }
      .menu-btn { display: inline-flex; }
      .hide-sm { display: none; }
      .user-chip-text { display: none; }
    }
  `]
})
export class StaffShellComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  api = inject(AdminApiService);
  defaults = ADMIN_CONSTANTS.DEFAULTS;
  msgs = ADMIN_CONSTANTS.MESSAGES;
  sidebarOpen = signal(false);
  themeMenuOpen = signal(false);
  notifMenuOpen = signal(false);
  private expiryTimer: any;
  private notifTimer: any;

  themeCssVars = computed<Record<string, string>>(() => {
    const t = this.api.activeTheme();
    if (!t) return {} as Record<string, string>;
    return {
      '--sidebar': t.sidebarBg,
      '--sb-text': t.sidebarText,
      '--sb-muted': t.sidebarMuted,
      '--sb-active-bg': t.sidebarActiveBg,
      '--sb-active-text': t.sidebarActiveText,
      '--indigo': t.primaryColor,
      '--indigo-mid': t.primaryMidColor,
      '--coral': t.accentColor,
      '--coral-hover': t.accentHoverColor,
      '--bg': t.bgColor,
      '--surface': t.surfaceColor,
      '--topbar-bg': t.topbarBg,
      '--border': t.borderColor,
      '--text': t.textColor,
      '--muted': t.mutedColor,
      '--table-head-bg': t.tableHeadBg,
      '--table-hover-bg': t.tableHoverBg,
      '--input-bg': t.inputBg
    };
  });

  private onWindowFocus = () => {
    if (this.api.session()?.token) {
      this.api.verifySession(() => this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } }));
    }
  };

  ngOnInit() {
    this.api.verifySession(() => this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } }));
    this.api.loadThemes();
    this.api.refreshStaffNotifications();
    this.scheduleExpiryLogout();
    this.notifTimer = setInterval(() => {
      if (this.api.session()?.token) this.api.refreshStaffNotifications();
    }, ADMIN_CONSTANTS.TIMING.STAFF_NOTIFICATION_POLL_MS);
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.onWindowFocus);
    }
  }

  ngOnDestroy() {
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    if (this.notifTimer) clearInterval(this.notifTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.onWindowFocus);
    }
  }

  toggleThemeMenu() {
    this.notifMenuOpen.set(false);
    this.themeMenuOpen.set(!this.themeMenuOpen());
    if (this.themeMenuOpen() && this.api.availableThemes().length === 0) {
      this.api.loadThemes();
    }
  }

  toggleNotifMenu() {
    this.themeMenuOpen.set(false);
    this.notifMenuOpen.set(!this.notifMenuOpen());
    if (this.notifMenuOpen()) {
      this.api.refreshStaffNotifications();
    }
  }

  closePopovers() {
    this.themeMenuOpen.set(false);
    this.notifMenuOpen.set(false);
  }

  pickTheme(t: UiTheme) {
    this.api.selectTheme(t.themeCode).subscribe({
      next: () => this.themeMenuOpen.set(false),
      error: () => {}
    });
  }

  markRead(n: StaffNotification) {
    if (!n.read) this.api.markStaffNotificationRead(n.id).subscribe();
  }

  markAllRead() {
    this.api.markAllStaffNotificationsRead().subscribe();
  }

  deleteNotif(n: StaffNotification) {
    this.api.deleteStaffNotification(n.id).subscribe();
  }

  severityPill(sev: string): string {
    switch ((sev || '').toUpperCase()) {
      case 'SUCCESS': return 'pill-green';
      case 'WARNING': return 'pill-amber';
      case 'ERROR': return 'pill-red';
      default: return 'pill-blue';
    }
  }

  initials(name: string): string {
    const parts = (name || 'U').trim().split(/\s+/);
    return (parts[0]?.[0] || '') + (parts[1]?.[0] || parts[0]?.[1] || '');
  }

  formatTime(iso: string): string {
    return iso ? iso.replace('T', ' ').slice(0, 16) : '';
  }

  private scheduleExpiryLogout() {
    const remaining = this.api.remainingSessionMs();
    if (remaining === null) return;
    if (remaining <= 0) {
      this.api.clearLocalSession();
      this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } });
      return;
    }
    const maxTimeout = 2_147_483_647;
    this.expiryTimer = setTimeout(() => {
      this.api.clearLocalSession();
      this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } });
    }, Math.min(remaining, maxTimeout));
  }

  roleTitle(): string {
    return (this.api.session()?.roleTitle || this.api.role() || this.defaults.ROLE_TITLE).toUpperCase();
  }

  bookingNavLabel(): string {
    switch (this.api.role()) {
      case 'PHLEBOTOMIST': return '🏠 My Sample Collections';
      case 'LAB_TECHNICIAN': return '🔬 Lab Sample Processing';
      case 'PATHOLOGIST': return '📋 Report Sign-Off Queue';
      default: return '📅 Bookings & Assignments';
    }
  }

  logout() {
    this.api.logout();
    this.router.navigateByUrl('/staff/login');
  }
}
