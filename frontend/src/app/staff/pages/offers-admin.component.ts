import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-offers-admin',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Promo Offers &amp; Coupons (catalog.promo_offer)</h2>
        <p class="muted">Create or update live discount offers shown on the website and validated at checkout</p>
      </div>
      <button type="button" class="btn btn-coral" (click)="openNew()">+ Add Promo Offer</button>
    </div>

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>Order</th><th>Code</th><th>Badge</th><th>Title</th><th>Discount</th><th>Min Order</th><th>Valid Until</th><th>Active</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (o of list(); track o.id) {
            <tr>
              <td><b>{{ o.displayOrder }}</b></td>
              <td><code>{{ o.code }}</code></td>
              <td><span class="pill pill-red">{{ o.badgeText }}</span></td>
              <td><strong>{{ o.title }}</strong><br><small class="muted">{{ o.description }}</small></td>
              <td>{{ o.discountPercent }}% (Max ₹{{ o.maxDiscount }})</td>
              <td>₹{{ o.minOrderAmount }}</td>
              <td>{{ o.validUntil || 'No expiry' }}</td>
              <td><span class="pill" [class.pill-green]="o.active" [class.pill-gray]="!o.active">{{ o.active ? 'Active' : 'Hidden' }}</span></td>
              <td style="white-space:nowrap">
                <button type="button" class="btn btn-outline btn-sm" (click)="edit(o)">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="remove(o.id)">Delete</button>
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
          <h3 style="margin-bottom:14px">{{ editing()!.id ? 'Edit Offer' : 'New Promo Offer' }}</h3>
          <div class="form-grid">
            <div><label>Promo Code *</label><input [(ngModel)]="editing()!.code" style="text-transform:uppercase" /></div>
            <div><label>Badge Text *</label><input [(ngModel)]="editing()!.badgeText" placeholder="FLAT 15% OFF" /></div>
            <div class="full-col"><label>Title *</label><input [(ngModel)]="editing()!.title" /></div>
            <div><label>Discount % *</label><input type="number" [(ngModel)]="editing()!.discountPercent" /></div>
            <div><label>Max Discount (₹)</label><input type="number" [(ngModel)]="editing()!.maxDiscount" /></div>
            <div><label>Min Order Amount (₹)</label><input type="number" [(ngModel)]="editing()!.minOrderAmount" /></div>
            <div><label>Valid Until</label><input type="date" [(ngModel)]="editing()!.validUntil" /></div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editing()!.displayOrder" /></div>
            <div style="display:flex;align-items:center;padding-top:18px">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editing()!.active" /> Active Offer</label>
            </div>
            <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editing()!.description"></textarea></div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editing.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="save()">Save Offer</button>
          </div>
        </div>
      </div>
    }
  `
})
export class OffersAdminComponent implements OnInit {
  private api = inject(AdminApiService);
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);
  editing = signal<any | null>(null);

  ngOnInit() { this.load(); }
  load() {
    this.api.offersPage(this.limit(), this.offset()).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }
  openNew() {
    this.editing.set({
      code: '', title: '', description: '', discountPercent: 10, maxDiscount: 300,
      minOrderAmount: 500, badgeText: '10% OFF', validUntil: '2027-12-31',
      displayOrder: this.total() + 1, active: true
    });
  }
  edit(o: any) { this.editing.set({ ...o }); }
  save() { this.api.saveOffer(this.editing()).subscribe(() => { this.editing.set(null); this.load(); }); }
  remove(id: number) { if (confirm('Delete this promo offer?')) this.api.deleteOffer(id).subscribe(() => this.load()); }
}
