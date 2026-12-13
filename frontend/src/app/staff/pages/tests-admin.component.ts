import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-tests-admin',
  imports: [FormsModule, RouterLink, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Individual Lab Tests (catalog.lab_test)</h2>
        <p class="muted">Manage test pricing, sample types, fasting flags, and display order</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <select [(ngModel)]="filterCat" (ngModelChange)="onFilterChange()" style="width:auto">
          <option value="ALL">All Categories</option>
          @for (c of categories(); track c.id) {
            <option [value]="c.code">{{ c.displayName }}</option>
          }
        </select>
        <a routerLink="/staff/categories" class="btn btn-outline btn-sm">🗂️ Manage Categories</a>
        <button type="button" class="btn btn-coral" (click)="openNew()">+ Add Lab Test</button>
      </div>
    </div>

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Order</th><th>Name</th><th>Category</th><th>Sample</th><th>Report</th><th>Price</th><th>Active</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (t of list(); track t.id) {
            <tr>
              <td><b>{{ t.displayOrder }}</b></td>
              <td><strong>{{ t.name }}</strong></td>
              <td><span class="pill pill-blue">{{ t.category }}</span></td>
              <td>{{ t.sampleType || 'Blood' }}</td>
              <td>{{ t.reportTime }}</td>
              <td><b>₹{{ t.price }}</b></td>
              <td><span class="pill" [class.pill-green]="t.active" [class.pill-gray]="!t.active">{{ t.active ? 'Active' : 'Hidden' }}</span></td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="edit(t)">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="remove(t.id)">Delete</button>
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
          <h3 style="margin-bottom:14px">{{ editing()!.id ? 'Edit Lab Test' : 'New Lab Test' }}</h3>
          <div class="form-grid">
            <div><label>Test Name *</label><input [(ngModel)]="editing()!.name" /></div>
            <div>
              <label style="display:flex;justify-content:space-between">
                <span>Category *</span>
                <a routerLink="/staff/categories" style="color:var(--indigo);font-size:.75rem;text-decoration:underline">Manage Categories →</a>
              </label>
              <select [(ngModel)]="editing()!.category">
                @for (c of activeCategories(); track c.id) {
                  <option [value]="c.code" [selected]="c.code === editing()!.category">{{ c.displayName }}</option>
                }
              </select>
            </div>
            <div><label>Price (₹) *</label><input type="number" [(ngModel)]="editing()!.price" /></div>
            <div><label>Sample Type</label><input [(ngModel)]="editing()!.sampleType" placeholder="Blood (Serum)" /></div>
            <div><label>Report Time</label><input [(ngModel)]="editing()!.reportTime" placeholder="Same day" /></div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editing()!.displayOrder" /></div>
            <div class="full-col" style="display:flex;gap:16px">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.fastingRequired" /> Fasting Required</label>
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.popular" /> Popular</label>
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.active" /> Active</label>
            </div>
            <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editing()!.description"></textarea></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="save()">Save Test</button>
          </div>
        </div>
      </div>
    }
  `
})
export class TestsAdminComponent implements OnInit {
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
    this.api.categories('TEST').subscribe(c => this.categories.set(c));
  }
  load() {
    this.api.testsPage(this.limit(), this.offset(), this.filterCat).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onFilterChange() { this.offset.set(0); this.load(); }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }
  openNew() {
    const firstCat = this.activeCategories()[0]?.code || this.categories()[0]?.code || '';
    this.editing.set({
      name: '', category: firstCat, description: '', price: 300, fastingRequired: false,
      reportTime: 'Same day', sampleType: 'Blood (Serum)', popular: true, displayOrder: this.total() + 1, active: true
    });
  }
  edit(t: any) { this.editing.set({ ...t }); }
  save() { this.api.saveTest(this.editing()).subscribe(() => { this.editing.set(null); this.load(); }); }
  remove(id: number) { if (confirm('Delete this lab test?')) this.api.deleteTest(id).subscribe(() => this.load()); }
}
