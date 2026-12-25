import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-audit-logs',
  imports: [FormsModule, PaginatorComponent],
  template: `
    @if (!api.isSuperAdmin()) {
      <div class="card" style="text-align:center;padding:40px">
        <h3>Access Restricted</h3>
        <p class="muted">Only <b>SUPER_ADMIN</b> can inspect the full staff activity trace.</p>
      </div>
    } @else {
      <div class="page-head">
        <div>
          <h2>Activity Audit Trail (admin.activity_log)</h2>
          <p class="muted">Complete trace of logins, user lifecycle changes, booking assignments, status transitions, catalog &amp; CMS edits</p>
        </div>
        <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
          <select [(ngModel)]="roleFilter" (change)="onFilterChange()" style="width:auto">
            <option value="ALL">All Staff Roles</option>
            @for (r of api.lookupList('STAFF_ROLE'); track r.id) { <option [value]="r.optionCode">{{ r.optionLabel }}</option> }
          </select>
          <select [(ngModel)]="entityFilter" (change)="onFilterChange()" style="width:auto">
            <option value="ALL">All Entities</option>
            <option value="AUTH">AUTH</option>
            <option value="STAFF_USER">STAFF_USER</option>
            <option value="BOOKING">BOOKING</option>
            <option value="PRESCRIPTION">PRESCRIPTION</option>
            <option value="INQUIRY">INQUIRY</option>
            <option value="PACKAGE">PACKAGE</option>
            <option value="TEST">TEST</option>
            <option value="OFFER">OFFER</option>
            <option value="CMS">CMS</option>
            <option value="DATABASE">DATABASE</option>
          </select>
          <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
        </div>
      </div>

      <div class="card table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Time</th>
              <th>Staff Member</th>
              <th>Role</th>
              <th>Action</th>
              <th>Entity</th>
              <th>Details</th>
            </tr>
          </thead>
          <tbody>
            @for (l of list(); track l.id) {
              <tr>
                <td style="white-space:nowrap"><small class="muted">{{ formatTime(l.createdAt) }}</small></td>
                <td><strong>{{ l.actorName }}</strong><br><small class="muted">{{ l.actorUsername }}</small></td>
                <td><span class="pill pill-blue">{{ l.actorRole }}</span></td>
                <td><code>{{ l.action }}</code></td>
                <td><span class="pill pill-gray">{{ l.entityType }} {{ l.entityId ? '#' + l.entityId : '' }}</span></td>
                <td style="max-width:420px">{{ l.details }}</td>
              </tr>
            } @empty { <tr><td colspan="6" class="muted">No activity logs recorded yet.</td></tr> }
          </tbody>
        </table>
        <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
      </div>
    }
  `
})
export class AuditLogsComponent implements OnInit {
  api = inject(AdminApiService);
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  roleFilter = 'ALL';
  entityFilter = 'ALL';

  ngOnInit() { if (this.api.isSuperAdmin()) this.load(); }
  load() {
    this.api.activityLogsPage(this.limit(), this.offset(), this.roleFilter, this.entityFilter).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onFilterChange() { this.offset.set(0); this.load(); }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }

  formatTime(iso: string): string {
    return iso ? iso.replace('T', ' ').slice(0, 19) : '';
  }
}
