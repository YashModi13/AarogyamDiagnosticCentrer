import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-packages-admin',
  imports: [FormsModule, RouterLink, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Health Packages (catalog.health_package)</h2>
        <p class="muted">Add, edit, reorder, or toggle packages shown on the public website</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select [(ngModel)]="filterCat" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Categories</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.code">{{ c.displayName }} ({{ c.code }})</option>
          }
        </select>
        <a routerLink="/staff/categories" class="btn btn-outline btn-sm">🗂️ Manage Categories</a>
        <button type="button" class="btn btn-coral" (click)="openNew()">+ Add Package</button>
      </div>
    </div>

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Order</th><th>Name</th><th>Category</th><th>Params</th><th>Price / MRP</th><th>Offer Badge</th><th>Active</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (p of list(); track p.id) {
            <tr>
              <td><b>{{ p.displayOrder }}</b></td>
              <td><strong>{{ p.name }}</strong><br><small class="muted">{{ p.idealFor }}</small></td>
              <td><span class="pill pill-blue">{{ p.category }}</span></td>
              <td>{{ p.parametersCount }}</td>
              <td><b>₹{{ p.price }}</b> <small class="muted" style="text-decoration:line-through;margin-left:6px">₹{{ p.mrp }}</small></td>
              <td>{{ p.offerBadge || '—' }}</td>
              <td><span class="pill" [class.pill-green]="p.active" [class.pill-gray]="!p.active">{{ p.active ? 'Active' : 'Hidden' }}</span></td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="edit(p)">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="remove(p.id)">Delete</button>
              </td>
            </tr>
          }
        </tbody>
      </table>
      <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
    </div>

    @if (editing()) {
      <div class="modal-backdrop" (click)="editing.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3 style="margin-bottom:14px">{{ editing()!.id ? 'Edit Package' : 'New Health Package' }}</h3>
          <div class="form-grid">
            <div><label>Package Name *</label><input [(ngModel)]="editing()!.name" /></div>
            <div>
              <label style="display:flex;justify-content:space-between">
                <span>Category *</span>
                <a routerLink="/staff/categories" style="color:var(--indigo);font-size:.75rem;text-decoration:underline">Manage Categories →</a>
              </label>
              <select [(ngModel)]="editing()!.category">
                @for (c of activeCategories(); track c.id) {
                  <option [value]="c.code" [selected]="c.code === editing()!.category">{{ c.displayName }} ({{ c.code }})</option>
                }
              </select>
            </div>
            <div><label>Offer Price (₹) *</label><input type="number" [(ngModel)]="editing()!.price" /></div>
            <div><label>MRP (₹) *</label><input type="number" [(ngModel)]="editing()!.mrp" /></div>
            <div><label>Parameters Count *</label><input type="number" [(ngModel)]="editing()!.parametersCount" /></div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editing()!.displayOrder" /></div>
            <div><label>Offer Badge (e.g. BESTSELLER)</label><input [(ngModel)]="editing()!.offerBadge" /></div>
            <div><label>Report Time</label><input [(ngModel)]="editing()!.reportTime" /></div>
            <div><label>Ideal For</label><input [(ngModel)]="editing()!.idealFor" /></div>
            <div style="display:flex;gap:14px;align-items:center;padding-top:18px">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.fastingRequired" /> Fasting Req</label>
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.popular" /> Popular</label>
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.active" /> Active</label>
            </div>
            <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editing()!.description"></textarea></div>
            <div class="full-col"><label>Included Tests / Profiles</label><textarea rows="3" [(ngModel)]="editing()!.includes"></textarea></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="save()">Save Package</button>
          </div>
        </div>
      </div>
    }
  `
})
export class PackagesAdminComponent implements OnInit {
  private api = inject(AdminApiService);
  list = signal<any[]>([]);
  categories = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  filterCat = 'ALL';
  editing = signal<any | null>(null);

  activeCategories = computed(() => this.categories().filter(c => c.active));

  ngOnInit() {
    this.load();
    this.api.categories('PACKAGE').subscribe(c => this.categories.set(c));
  }
  load() {
    this.api.packagesPage(this.limit(), this.offset(), this.filterCat).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onFilterChange() { this.offset.set(0); this.load(); }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }
  openNew() {
    const firstCat = this.activeCategories()[0]?.code || this.categories()[0]?.code || '';
    this.editing.set({
      name: '', category: firstCat, description: '', parametersCount: 60, price: 999, mrp: 1800,
      includes: '', fastingRequired: true, reportTime: '24 Hours', popular: true, idealFor: 'All Adults',
      offerBadge: '', displayOrder: this.total() + 1, active: true
    });
  }
  edit(p: any) { this.editing.set({ ...p }); }
  save() { this.api.savePackage(this.editing()).subscribe(() => { this.editing.set(null); this.load(); }); }
  remove(id: number) { if (confirm('Delete this package?')) this.api.deletePackage(id).subscribe(() => this.load()); }
}
