import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-categories-admin',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Catalog Categories (catalog.catalog_category)</h2>
        <p class="muted">Manage Health Package &amp; Individual Lab Test categories shown across Admin and the Public Website</p>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        <div class="tab-pills">
          <button type="button" [class.active]="filterType() === 'ALL'" (click)="setType('ALL')">All ({{ totalAll() }})</button>
          <button type="button" [class.active]="filterType() === 'PACKAGE'" (click)="setType('PACKAGE')">Package Categories</button>
          <button type="button" [class.active]="filterType() === 'TEST'" (click)="setType('TEST')">Lab Test Categories</button>
        </div>
        <button type="button" class="btn btn-coral" (click)="openNew()">+ Add Category</button>
      </div>
    </div>

    @if (errorMsg()) {
      <div class="err-bar">
        <span>⚠️ {{ errorMsg() }}</span>
        <button type="button" class="btn btn-outline btn-sm" (click)="errorMsg.set('')">✕</button>
      </div>
    }

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Order</th>
            <th>Type</th>
            <th>Code</th>
            <th>Display Name</th>
            <th>Description</th>
            <th>Items Using</th>
            <th>Active</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (c of list(); track c.id) {
            <tr>
              <td><b>{{ c.displayOrder }}</b></td>
              <td>
                <span class="pill" [class.pill-blue]="c.categoryType === 'PACKAGE'" [class.pill-amber]="c.categoryType === 'TEST'">
                  {{ c.categoryType }}
                </span>
              </td>
              <td><code>{{ c.code }}</code></td>
              <td><strong>{{ c.displayName }}</strong></td>
              <td><small class="muted">{{ c.description || '—' }}</small></td>
              <td><b>{{ c.itemCount || 0 }}</b></td>
              <td>
                <span class="pill" [class.pill-green]="c.active" [class.pill-gray]="!c.active">
                  {{ c.active ? 'Active' : 'Hidden' }}
                </span>
              </td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="edit(c)">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="remove(c)">Delete</button>
              </td>
            </tr>
          } @empty {
            <tr><td colspan="8" class="muted">No categories found.</td></tr>
          }
        </tbody>
      </table>
      <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
    </div>

    @if (editing()) {
      <div class="modal-backdrop" (click)="editing.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3 style="margin-bottom:14px">{{ editing()!.id ? 'Edit Category' : 'New Catalog Category' }}</h3>
          <div class="form-grid">
            <div>
              <label>Category For *</label>
              <select [(ngModel)]="editing()!.categoryType" [disabled]="!!editing()!.id">
                <option value="PACKAGE">Health Packages (PACKAGE)</option>
                <option value="TEST">Individual Lab Tests (TEST)</option>
              </select>
            </div>
            <div>
              <label>Category Code * (e.g. DIABETES, AAROGYAM)</label>
              <input [(ngModel)]="editing()!.code" placeholder="Unique code" />
            </div>
            <div>
              <label>Display Name *</label>
              <input [(ngModel)]="editing()!.displayName" placeholder="Friendly name shown in filters" />
            </div>
            <div>
              <label>Display Order</label>
              <input type="number" [(ngModel)]="editing()!.displayOrder" />
            </div>
            <div class="full-col">
              <label>Description</label>
              <input [(ngModel)]="editing()!.description" placeholder="Short description for admin & website" />
            </div>
            <div class="full-col" style="display:flex;gap:8px;align-items:center">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.active" /> Active on website &amp; dropdowns</label>
            </div>
          </div>
          @if (modalError()) {
            <div style="color:#991B1B;background:#FEE2E2;padding:8px 10px;border-radius:7px;font-size:.82rem;margin-top:10px">{{ modalError() }}</div>
          }
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="save()">Save Category</button>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .tab-pills { display: flex; gap: 6px; background: var(--surface); border: 1px solid var(--border); padding: 4px; border-radius: 9px; }
    .tab-pills button { border: 0; background: transparent; padding: 6px 12px; border-radius: 6px; font-weight: 600; font-size: 0.8rem; cursor: pointer; color: var(--muted); }
    .tab-pills button.active { background: var(--indigo); color: #fff; }
    .err-bar { display: flex; justify-content: space-between; align-items: center; background: var(--soft-red-bg); border: 1px solid var(--soft-red-border); color: var(--soft-red-text); padding: 10px 14px; border-radius: 9px; margin-bottom: 14px; font-size: 0.85rem; }
    code { background: var(--surface-alt); color: var(--text); padding: 2px 6px; border-radius: 5px; font-size: 0.8rem; }
  `]
})
export class CategoriesAdminComponent implements OnInit {
  private api = inject(AdminApiService);
  list = signal<any[]>([]);
  total = signal(0);
  totalAll = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  filterType = signal<'ALL' | 'PACKAGE' | 'TEST'>('ALL');
  editing = signal<any | null>(null);
  errorMsg = signal('');
  modalError = signal('');

  ngOnInit() { this.load(); }

  load() {
    this.api.categoriesPage(this.limit(), this.offset(), this.filterType()).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
      this.totalAll.set(res.summary?.['totalAll'] ?? res.total);
    });
  }

  setType(t: 'ALL' | 'PACKAGE' | 'TEST') {
    this.filterType.set(t);
    this.offset.set(0);
    this.load();
  }

  onPage(e: PageEvent) {
    this.limit.set(e.limit);
    this.offset.set(e.offset);
    this.load();
  }

  openNew() {
    this.modalError.set('');
    const defaultType = this.filterType() === 'TEST' ? 'TEST' : 'PACKAGE';
    const nextOrder = this.total() + 1;
    this.editing.set({
      categoryType: defaultType,
      code: '',
      displayName: '',
      description: '',
      displayOrder: nextOrder,
      active: true
    });
  }

  edit(c: any) {
    this.modalError.set('');
    this.editing.set({ ...c });
  }

  save() {
    this.modalError.set('');
    this.api.saveCategory(this.editing()).subscribe({
      next: () => { this.editing.set(null); this.load(); },
      error: err => this.modalError.set(err?.error?.message || 'Unable to save category.')
    });
  }

  remove(c: any) {
    if (!confirm(`Delete category "${c.code}"?`)) return;
    this.errorMsg.set('');
    this.api.deleteCategory(c.id).subscribe({
      next: () => this.load(),
      error: err => this.errorMsg.set(err?.error?.message || 'Unable to delete category.')
    });
  }
}
