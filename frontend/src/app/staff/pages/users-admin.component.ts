import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-users-admin',
  imports: [FormsModule, PaginatorComponent],
  template: `
    @if (!api.isSuperAdmin()) {
      <div class="card" style="text-align:center;padding:40px">
        <h3>Access Restricted</h3>
        <p class="muted">Only <b>SUPER_ADMIN</b> can add, edit, or deactivate staff users.</p>
      </div>
    } @else {
      <div class="page-head">
        <div>
          <h2>Staff Users &amp; Role Management (SUPER_ADMIN Only)</h2>
          <p class="muted">Add, edit username/password, copy access details &amp; send on WhatsApp to staff</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center">
          <select [(ngModel)]="roleFilter" (ngModelChange)="onFilterChange()" style="width:auto">
            <option value="ALL">All Roles</option>
            @for (r of api.lookupList('STAFF_ROLE'); track r.id) { <option [value]="r.optionCode">{{ r.optionLabel }}</option> }
          </select>
          <select [(ngModel)]="statusFilter" (ngModelChange)="onFilterChange()" style="width:auto">
            <option value="ALL">All Status</option>
            <option value="ACTIVE">Active Only</option>
            <option value="INACTIVE">Inactive Only</option>
          </select>
          <button type="button" class="btn btn-coral" (click)="openNew()">+ Add Staff User</button>
        </div>
      </div>

      @if (savedShare(); as share) {
        <div class="card" style="margin-bottom:16px;border:1px solid var(--soft-green-border);background:var(--soft-green-bg);color:var(--soft-green-text);padding:14px 16px">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
            <div style="flex:1;min-width:260px">
              <strong style="color:#166534">Saved {{ share.fullName }} ({{ share.username }})</strong>
              <p class="muted" style="font-size:.82rem;margin:2px 0 8px">
                Copy full login info or send it directly to {{ share.phone || 'staff WhatsApp' }}:
              </p>
              <pre style="margin:0;padding:10px;background:var(--surface);border:1px solid var(--soft-green-border);border-radius:8px;font-size:.79rem;white-space:pre-wrap;font-family:inherit;color:var(--text)">{{ share.text }}</pre>
            </div>
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <button type="button" class="btn btn-outline btn-sm" (click)="copyShare(share.text, 'banner')">
                {{ copiedKey() === 'banner' ? '✓ Copied!' : '📋 Copy Full Info' }}
              </button>
              <a class="btn btn-primary btn-sm" [href]="whatsappUrl(share.phone, share.text)" target="_blank" rel="noopener">
                💬 Send on WhatsApp
              </a>
              <button type="button" class="btn btn-outline btn-sm" (click)="savedShare.set(null)">✕</button>
            </div>
          </div>
        </div>
      }

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Staff Name</th>
              <th>Username / Email</th>
              <th>Phone</th>
              <th>Role</th>
              <th>2FA (OTP)</th>
              <th>Status</th>
              <th>Created By</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            @for (u of list(); track u.id) {
              <tr [style.opacity]="u.active ? 1 : 0.65">
                <td><b>#{{ u.id }}</b></td>
                <td><strong>{{ u.fullName }}</strong></td>
                <td><code>{{ u.username }}</code></td>
                <td>{{ u.phone || '—' }}</td>
                <td><span class="pill" [class]="roleBadge(u.role)">{{ u.role }}</span></td>
                <td>
                  <button
                    type="button"
                    class="pill"
                    [class.pill-green]="u.twoFactorEnabled"
                    [class.pill-gray]="!u.twoFactorEnabled"
                    style="border:0;cursor:pointer"
                    (click)="toggleTwoFactor(u)"
                    title="Click to toggle Email OTP Two-Factor Auth for this user"
                  >
                    {{ u.twoFactorEnabled ? '🔒 ON' : 'OFF' }}
                  </button>
                </td>
                <td>
                  <span class="pill" [class.pill-green]="u.active" [class.pill-red]="!u.active">
                    {{ u.active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="muted">{{ u.createdBy || 'SYSTEM' }}</td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="openEdit(u)">Edit</button>
                  <button
                    type="button"
                    class="btn btn-outline btn-sm"
                    style="margin-left:6px"
                    (click)="copyShare(buildShareText(u), 'row-' + u.id)"
                    title="Copy portal & login details"
                  >
                    {{ copiedKey() === 'row-' + u.id ? '✓ Copied' : '📋 Copy' }}
                  </button>
                  <a
                    class="btn btn-primary btn-sm"
                    style="margin-left:6px"
                    [href]="whatsappUrl(u.phone, buildShareText(u))"
                    target="_blank"
                    rel="noopener"
                    title="Send portal details directly to staff WhatsApp"
                  >
                    💬 WhatsApp
                  </a>
                  @if (u.id !== api.session()?.userId) {
                    <button
                      type="button"
                      class="btn btn-sm"
                      [class.btn-danger]="u.active"
                      [class.btn-primary]="!u.active"
                      style="margin-left:6px"
                      (click)="toggleActive(u)"
                    >
                      {{ u.active ? 'Deactivate' : 'Activate' }}
                    </button>
                  }
                </td>
              </tr>
            }
          </tbody>
        </table>
        <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
      </div>

      <div class="card table-wrap" style="margin-top:20px">
        <div style="margin-bottom:12px">
          <h3 style="font-size:1.05rem;color:var(--indigo)">🛡️ Role-Wise Page Access &amp; Work Permissions (admin.role_permission)</h3>
          <small class="muted">Controls which Admin UI pages, data queues, and workflow actions each role receives upon login</small>
        </div>
        <table class="data-table">
          <thead>
            <tr>
              <th>Role</th>
              <th>Portal Title &amp; Work Scope</th>
              <th>Allowed UI Pages</th>
              <th>Allowed Actions</th>
              <th>Edit</th>
            </tr>
          </thead>
          <tbody>
            @for (rp of rolePerms(); track rp.roleCode) {
              <tr>
                <td><span class="pill" [class]="roleBadge(rp.roleCode)">{{ rp.roleCode }}</span></td>
                <td style="max-width:260px">
                  <strong>{{ rp.roleTitle }}</strong><br>
                  <small class="muted">{{ rp.workScope }}</small>
                </td>
                <td style="max-width:280px">
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    @for (pg of splitCsv(rp.allowedPages); track pg) {
                      <span class="pill pill-blue" style="font-size:.69rem">{{ pg }}</span>
                    }
                  </div>
                </td>
                <td style="max-width:260px">
                  <div style="display:flex;gap:4px;flex-wrap:wrap">
                    @for (act of splitCsv(rp.allowedActions); track act) {
                      <span class="pill pill-gray" style="font-size:.69rem">{{ act }}</span>
                    }
                  </div>
                </td>
                <td>
                  <button type="button" class="btn btn-outline btn-sm" (click)="openEditPerm(rp)">Configure</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>

      @if (editingPerm()) {
        <div class="modal-backdrop" (click)="editingPerm.set(null)">
          <div class="modal-box" (click)="$event.stopPropagation()">
            <h3 style="margin-bottom:12px">Configure Role Access — {{ editingPerm()!.roleCode }}</h3>
            <div class="form-grid">
              <div class="full-col">
                <label>Portal Title</label>
                <input [(ngModel)]="editingPerm()!.roleTitle" />
              </div>
              <div class="full-col">
                <label>Work Scope Description</label>
                <input [(ngModel)]="editingPerm()!.workScope" />
              </div>
              <div class="full-col">
                <label>Allowed Admin UI Pages</label>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:6px;padding:8px;border:1px solid var(--border);border-radius:8px;background:var(--surface-alt)">
                  @for (pg of allPageKeys; track pg) {
                    <label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:500">
                      <input type="checkbox"
                             [checked]="hasPermToken(editingPerm()!.allowedPages, pg)"
                             [disabled]="editingPerm()!.roleCode === 'SUPER_ADMIN'"
                             (change)="togglePermPage(pg)" />
                      <span>{{ pg }}</span>
                    </label>
                  }
                </div>
              </div>
              <div class="full-col">
                <label>Allowed Actions (incl. Database Export / Import)</label>
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(195px,1fr));gap:6px;padding:8px;border:1px solid var(--border);border-radius:8px;background:var(--surface-alt)">
                  @for (act of allActionKeys; track act) {
                    <label style="display:flex;gap:6px;align-items:center;margin:0;font-weight:500">
                      <input type="checkbox"
                             [checked]="hasPermToken(editingPerm()!.allowedActions, act)"
                             [disabled]="editingPerm()!.roleCode === 'SUPER_ADMIN'"
                             (change)="togglePermAction(act)" />
                      <span>{{ act }}</span>
                    </label>
                  }
                </div>
              </div>
            </div>
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button type="button" class="btn btn-outline" (click)="editingPerm.set(null)">Cancel</button>
              <button type="button" class="btn btn-primary" (click)="savePerm()">Save Role Access</button>
            </div>
          </div>
        </div>
      }

      @if (editing()) {
        <div class="modal-backdrop" (click)="editing.set(null)">
          <div class="modal-box" (click)="$event.stopPropagation()">
            <h3 style="margin-bottom:14px">{{ editing()!.id ? 'Edit Staff User' : 'Add New Staff User' }}</h3>
            <div class="form-grid">
              <div>
                <label>Full Name *</label>
                <input [(ngModel)]="editing()!.fullName" placeholder="e.g. Ramesh Desai" />
              </div>
              <div>
                <label>Role *</label>
                <select [(ngModel)]="editing()!.role">
                  @for (r of api.lookupList('STAFF_ROLE'); track r.id) { <option [value]="r.optionCode">{{ r.optionLabel }}</option> }
                </select>
              </div>
              <div>
                <label>Email ID * (used for login &amp; OTP)</label>
                <input type="email" [(ngModel)]="editing()!.username" placeholder="staff@aarogyamdiagnostics.in" required />
              </div>
              <div>
                <label>Mobile Number (WhatsApp) *</label>
                <input type="tel" [(ngModel)]="editing()!.phone" maxlength="14" placeholder="10-digit mobile (e.g. 9825011223)" required />
              </div>
              <div class="full-col">
                <label style="display:flex;align-items:center;gap:8px;margin:0;cursor:pointer;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--surface-alt)">
                  <input type="checkbox" [(ngModel)]="editing()!.twoFactorEnabled" />
                  <span><b>Require Two-Factor Authentication (Gmail OTP)</b> on sign-in for this user</span>
                </label>
              </div>
              <div class="full-col">
                <label>{{ editing()!.id ? 'Reset Password (leave blank to keep current)' : 'Password *' }}</label>
                <div style="position:relative;display:flex;align-items:center">
                  <input
                    [(ngModel)]="editing()!.password"
                    [type]="showPassword() ? 'text' : 'password'"
                    placeholder="Enter password"
                    style="width:100%;padding-right:42px"
                  />
                  <button
                    type="button"
                    (click)="showPassword.set(!showPassword())"
                    [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
                    style="position:absolute;right:10px;background:transparent;border:0;padding:4px;display:inline-flex;align-items:center;color:#64748B;cursor:pointer"
                  >
                    @if (showPassword()) {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                        <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                        <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
                        <line x1="1" y1="1" x2="23" y2="23"/>
                      </svg>
                    } @else {
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                        <circle cx="12" cy="12" r="3"/>
                      </svg>
                    }
                  </button>
                </div>
              </div>
            </div>
            @if (formError()) {
              <div style="color:#b91c1c;font-size:.84rem;font-weight:600;margin-top:10px">{{ formError() }}</div>
            }
            <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:16px;flex-wrap:wrap">
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="copyShare(buildShareText(editing()!, editing()!.password), 'modal')">
                  {{ copiedKey() === 'modal' ? '✓ Copied!' : '📋 Copy Info' }}
                </button>
                <a
                  class="btn btn-outline btn-sm"
                  [href]="whatsappUrl(editing()!.phone, buildShareText(editing()!, editing()!.password))"
                  target="_blank"
                  rel="noopener"
                >
                  💬 Send WhatsApp
                </a>
              </div>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
                <button type="button" class="btn btn-primary" (click)="save()">Save Staff User</button>
              </div>
            </div>
          </div>
        </div>
      }
    }
  `
})
export class UsersAdminComponent implements OnInit {
  api = inject(AdminApiService);
  private router = inject(Router);
  list = signal<any[]>([]);
  rolePerms = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  roleFilter = 'ALL';
  statusFilter = 'ALL';
  editing = signal<any | null>(null);
  editingPerm = signal<any | null>(null);
  formError = signal('');
  showPassword = signal(false);
  copiedKey = signal('');
  savedShare = signal<{ fullName: string; username: string; phone: string; text: string } | null>(null);

  allPageKeys = [...ADMIN_CONSTANTS.RBAC_KEYS.PAGES];

  allActionKeys = [...ADMIN_CONSTANTS.RBAC_KEYS.ACTIONS];

  ngOnInit() {
    if (this.api.isSuperAdmin()) {
      this.load();
      this.loadPerms();
    }
  }
  loadPerms() { this.api.rolePermissions().subscribe(r => this.rolePerms.set(r)); }
  load() {
    this.api.usersPage(this.limit(), this.offset(), this.roleFilter, this.statusFilter).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onFilterChange() { this.offset.set(0); this.load(); }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }

  openNew() {
    this.formError.set('');
    this.showPassword.set(false);
    this.editing.set({ username: '', fullName: '', phone: '', role: 'PHLEBOTOMIST', password: '', twoFactorEnabled: true });
  }

  openEdit(u: any) {
    this.formError.set('');
    this.showPassword.set(false);
    this.editing.set({
      id: u.id,
      originalUsername: u.username,
      username: u.username,
      fullName: u.fullName,
      phone: u.phone || '',
      role: u.role,
      password: '',
      twoFactorEnabled: u.twoFactorEnabled !== false
    });
  }

  private normalizeMobile10(raw: string): string {
    let digits = String(raw || '').replace(/\D/g, '');
    if (digits.length === 12 && digits.startsWith('91')) digits = digits.substring(2);
    if (digits.length === 11 && digits.startsWith('0')) digits = digits.substring(1);
    return digits;
  }

  save() {
    const e = this.editing();
    const msgs = ADMIN_CONSTANTS.MESSAGES;
    const fullName = String(e.fullName || '').trim();
    const newUsername = String(e.username || '').trim().toLowerCase();
    const cleanPhone = this.normalizeMobile10(e.phone);
    const enteredPassword = String(e.password || '').trim();

    if (!fullName) {
      this.formError.set(msgs.USER_NAME_REQUIRED);
      return;
    }
    if (!newUsername) {
      this.formError.set(msgs.USER_EMAIL_REQUIRED);
      return;
    }
    if (!ADMIN_CONSTANTS.REGEX.EMAIL.test(newUsername)) {
      this.formError.set(msgs.USER_EMAIL_INVALID);
      return;
    }
    if (!cleanPhone) {
      this.formError.set(msgs.USER_PHONE_REQUIRED);
      return;
    }
    if (!ADMIN_CONSTANTS.REGEX.MOBILE_10.test(cleanPhone)) {
      this.formError.set(msgs.USER_PHONE_INVALID);
      return;
    }
    if (!e.id && !enteredPassword) {
      this.formError.set(msgs.USER_PASSWORD_REQUIRED);
      return;
    }
    const selfCredsChanged = !!e.id &&
      e.id === this.api.session()?.userId &&
      (enteredPassword.length > 0 || newUsername !== String(e.originalUsername || '').trim().toLowerCase());

    const obs = e.id
      ? this.api.updateUser(e.id, {
          username: newUsername,
          fullName,
          phone: cleanPhone,
          role: e.role,
          newPassword: enteredPassword,
          twoFactorEnabled: !!e.twoFactorEnabled
        })
      : this.api.createUser({
          username: newUsername,
          fullName,
          phone: cleanPhone,
          role: e.role,
          password: enteredPassword,
          twoFactorEnabled: !!e.twoFactorEnabled
        });

    obs.subscribe({
      next: saved => {
        const shareText = this.buildShareText(saved, enteredPassword);
        if (selfCredsChanged) {
          this.editing.set(null);
          this.api.clearLocalSession();
          this.router.navigate(['/staff/login'], { queryParams: { reason: 'credentials_updated' } });
          return;
        }
        this.savedShare.set({
          fullName: saved.fullName,
          username: saved.username,
          phone: saved.phone || '',
          text: shareText
        });
        if (saved.id === this.api.session()?.userId) {
          this.api.verifySession();
        }
        this.editing.set(null);
        this.load();
      },
      error: err => this.formError.set(err?.error?.message || 'Could not save user.')
    });
  }

  buildShareText(u: any, plainPassword?: string): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const loginUrl = `${origin}/staff/login`;
    const roleLabel = this.api.lookupLabel('STAFF_ROLE', u.role);
    const lines = [
      '*Aarogyam Diagnostic Centre — Staff Portal Access*',
      '',
      `*Name:* ${u.fullName || '-'}`,
      `*Role:* ${roleLabel} (${u.role || '-'})`,
      `*Login URL:* ${loginUrl}`,
      `*Username / Email:* ${u.username || '-'}`
    ];
    if (plainPassword && plainPassword.trim()) {
      lines.push(`*Password:* ${plainPassword.trim()}`);
    } else {
      lines.push('*Password:* (Unchanged — use your existing password)');
    }
    if (u.phone && String(u.phone).trim()) {
      lines.push(`*Registered Phone:* ${String(u.phone).trim()}`);
    }
    return lines.join('\n');
  }

  copyShare(text: string, key: string) {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).then(() => {
        this.copiedKey.set(key);
        setTimeout(() => {
          if (this.copiedKey() === key) this.copiedKey.set('');
        }, 2200);
      });
    }
  }

  whatsappUrl(phone: string | null | undefined, text: string): string {
    let digits = String(phone || '').replace(/\D/g, '');
    if (digits.length === 11 && digits.startsWith('0')) {
      digits = digits.substring(1);
    }
    if (digits.length === 10) {
      digits = ADMIN_CONSTANTS.COUNTRY_CODE + digits;
    }
    const base = digits ? `${ADMIN_CONSTANTS.WHATSAPP_BASE}${digits}` : ADMIN_CONSTANTS.WHATSAPP_BASE;
    return `${base}?text=${encodeURIComponent(text)}`;
  }

  toggleActive(u: any) {
    const target = !u.active;
    const msg = target
      ? `Reactivate ${u.fullName} (${u.role})?`
      : `Deactivate (soft-delete) ${u.fullName} (${u.role})? They will be logged out and unable to sign in.`;
    if (!confirm(msg)) return;
    this.api.setUserActive(u.id, target).subscribe({
      next: () => this.load(),
      error: err => alert(err?.error?.message || 'Unable to change user status.')
    });
  }

  toggleTwoFactor(u: any) {
    const nextVal = !u.twoFactorEnabled;
    this.api.setUserTwoFactor(u.id, nextVal).subscribe({
      next: () => this.load(),
      error: err => alert(err?.error?.message || 'Unable to update 2FA setting.')
    });
  }

  roleBadge(role: string): string {
    return this.api.lookupExtra('STAFF_ROLE', role) || 'pill-gray';
  }

  splitCsv(csv?: string): string[] {
    return (csv || '').split(',').map(s => s.trim()).filter(Boolean);
  }

  hasPermToken(csv: string, key: string): boolean {
    return this.splitCsv(csv).includes(key);
  }

  togglePermPage(pg: string) {
    const e = this.editingPerm();
    if (!e) return;
    const set = new Set(this.splitCsv(e.allowedPages));
    if (set.has(pg)) set.delete(pg); else set.add(pg);
    e.allowedPages = this.allPageKeys.filter(k => set.has(k)).join(',');
  }

  togglePermAction(act: string) {
    const e = this.editingPerm();
    if (!e) return;
    const set = new Set(this.splitCsv(e.allowedActions));
    if (set.has(act)) set.delete(act); else set.add(act);
    e.allowedActions = this.allActionKeys.filter(k => set.has(k)).join(',');
  }

  openEditPerm(rp: any) { this.editingPerm.set({ ...rp }); }

  savePerm() {
    const e = this.editingPerm();
    if (!e) return;
    this.api.updateRolePermission(e.roleCode, e).subscribe(() => {
      this.editingPerm.set(null);
      this.loadPerms();
    });
  }
}
