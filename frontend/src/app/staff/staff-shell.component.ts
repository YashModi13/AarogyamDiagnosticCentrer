import { Component, OnDestroy, OnInit, inject, signal } from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AdminApiService } from './core/admin-api.service';

@Component({
  selector: 'app-staff-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive],
  template: `
    @if (api.session()) {
      <div class="admin-shell">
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
          </nav>
        </aside>

        <div class="main-col">
          <header class="topbar">
            <div style="display:flex;align-items:center;gap:10px">
              <button type="button" class="btn btn-outline btn-sm menu-btn" (click)="sidebarOpen.set(!sidebarOpen())">☰</button>
              <strong style="font-size:.95rem;color:#0F172A">Aarogyam Staff &amp; Operations Portal</strong>
            </div>

            <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
              <a routerLink="/" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
                View Public Website ↗
              </a>
              <span class="user-chip">{{ api.session()!.fullName }} ({{ api.session()!.role }})</span>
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
    .admin-shell { display: flex; min-height: 100vh; background: #F1F5F9; }
    .sidebar {
      width: 268px;
      background: #0F172A;
      color: #E2E8F0;
      flex-shrink: 0;
      display: flex;
      flex-direction: column;
      padding: 18px 12px;
      position: sticky;
      top: 0;
      height: 100vh;
      overflow-y: auto;
    }
    .sb-brand {
      padding: 8px 12px 16px;
      border-bottom: 1px solid rgba(255,255,255,0.1);
      display: flex;
      flex-direction: column;
    }
    .sb-brand strong { font-size: 1.15rem; color: #fff; letter-spacing: 0.04em; }
    .sb-brand span { font-size: 0.66rem; color: #F87171; font-weight: 700; letter-spacing: 0.1em; }
    .sb-group { font-size: 0.68rem; text-transform: uppercase; letter-spacing: 0.08em; color: #94A3B8; font-weight: 700; padding: 16px 10px 6px; }
    .sb-nav { display: flex; flex-direction: column; gap: 3px; }
    .sb-nav a {
      padding: 9px 12px;
      border-radius: 8px;
      font-size: 0.86rem;
      font-weight: 500;
      color: #CBD5E1;
      transition: background 0.15s, color 0.15s;
    }
    .sb-nav a:hover { background: rgba(255,255,255,0.08); color: #fff; }
    .sb-nav a.active { background: var(--indigo-mid); color: #fff; font-weight: 700; }

    .main-col { flex: 1; display: flex; flex-direction: column; min-width: 0; }
    .topbar {
      background: #fff;
      border-bottom: 1px solid var(--border);
      padding: 12px 22px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      position: sticky;
      top: 0;
      z-index: 40;
    }
    .user-chip { background: #EEF2FF; color: var(--indigo); padding: 4px 10px; border-radius: 999px; font-size: 0.78rem; font-weight: 700; }
    .content-area { padding: 22px; flex: 1; }
    .menu-btn { display: none; }

    @media (max-width: 960px) {
      .sidebar { position: fixed; left: -280px; z-index: 80; transition: left 0.2s; }
      .sidebar.open { left: 0; }
      .menu-btn { display: inline-flex; }
    }
  `]
})
export class StaffShellComponent implements OnInit, OnDestroy {
  private router = inject(Router);
  api = inject(AdminApiService);
  sidebarOpen = signal(false);
  private expiryTimer: any;
  private onWindowFocus = () => {
    if (this.api.session()?.token) {
      this.api.verifySession(() => this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } }));
    }
  };

  ngOnInit() {
    this.api.verifySession(() => this.router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } }));
    this.scheduleExpiryLogout();
    if (typeof window !== 'undefined') {
      window.addEventListener('focus', this.onWindowFocus);
    }
  }

  ngOnDestroy() {
    if (this.expiryTimer) clearTimeout(this.expiryTimer);
    if (typeof window !== 'undefined') {
      window.removeEventListener('focus', this.onWindowFocus);
    }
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
    return (this.api.session()?.roleTitle || this.api.role() || 'STAFF CONSOLE').toUpperCase();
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
