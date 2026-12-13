import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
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
          <p class="muted">Add, edit, and activate/deactivate Phlebotomist, Lab Technician, Pathologist, Admin &amp; Super Admin accounts</p>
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

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Staff Name</th>
              <th>Username / Email</th>
              <th>Phone</th>
              <th>Role</th>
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
                  <span class="pill" [class.pill-green]="u.active" [class.pill-red]="!u.active">
                    {{ u.active ? 'Active' : 'Inactive' }}
                  </span>
                </td>
                <td class="muted">{{ u.createdBy || 'SYSTEM' }}</td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="openEdit(u)">Edit</button>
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
                <div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:6px;padding:8px;border:1px solid var(--border);border-radius:8px;background:#F8FAFC">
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
                <label>Username / Email *</label>
                <input [(ngModel)]="editing()!.username" [disabled]="!!editing()!.id" placeholder="staff@aarogyamdiagnostics.in" />
              </div>
              <div>
                <label>Phone</label>
                <input [(ngModel)]="editing()!.phone" placeholder="+91 98..." />
              </div>
              <div class="full-col">
                <label>{{ editing()!.id ? 'Reset Password (leave blank to keep current)' : 'Password *' }}</label>
                <input [(ngModel)]="editing()!.password" type="password" placeholder="Enter password" />
              </div>
            </div>
            @if (formError()) {
              <div style="color:#b91c1c;font-size:.84rem;font-weight:600;margin-top:10px">{{ formError() }}</div>
            }
            <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
              <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
              <button type="button" class="btn btn-primary" (click)="save()">Save Staff User</button>
            </div>
          </div>
        </div>
      }
    }
  `
})
export class UsersAdminComponent implements OnInit {
  api = inject(AdminApiService);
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

  allPageKeys = [
    'OVERVIEW', 'BOOKINGS', 'MESSAGES', 'PRESCRIPTIONS', 'INQUIRIES',
    'PACKAGES', 'TESTS', 'CATEGORIES', 'OFFERS',
    'CMS_SECTIONS', 'CMS_SETTINGS', 'CMS_CONTENT', 'USERS', 'AUDIT_LOGS'
  ];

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
    this.editing.set({ username: '', fullName: '', phone: '', role: 'PHLEBOTOMIST', password: '' });
  }

  openEdit(u: any) {
    this.formError.set('');
    this.editing.set({ id: u.id, username: u.username, fullName: u.fullName, phone: u.phone || '', role: u.role, password: '' });
  }

  save() {
    const e = this.editing();
    if (!e.fullName?.trim()) { this.formError.set('Full name is required.'); return; }
    if (!e.id && (!e.username?.trim() || !e.password?.trim())) {
      this.formError.set('Username and password are required for new staff users.');
      return;
    }
    const obs = e.id
      ? this.api.updateUser(e.id, { fullName: e.fullName, phone: e.phone, role: e.role, newPassword: e.password })
      : this.api.createUser({ username: e.username, fullName: e.fullName, phone: e.phone, role: e.role, password: e.password });

    obs.subscribe({
      next: () => { this.editing.set(null); this.load(); },
      error: err => this.formError.set(err?.error?.message || 'Could not save user.')
    });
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
