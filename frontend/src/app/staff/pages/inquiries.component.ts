import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-inquiries',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Callback &amp; Partner Inquiries (orders.inquiry)</h2>
        <p class="muted">Manage Contact callbacks, Franchise applications, and Corporate camp inquiries</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
    </div>

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr><th>ID</th><th>Name &amp; Contact</th><th>City</th><th>Type</th><th>Message</th><th>Status</th><th>Actions</th></tr>
        </thead>
        <tbody>
          @for (i of list(); track i.id) {
            <tr>
              <td><b>#INQ-{{ i.id }}</b></td>
              <td><strong>{{ i.name }}</strong><br><small class="muted">{{ i.phone }} {{ i.email ? '· ' + i.email : '' }}</small></td>
              <td>{{ i.city || '—' }}</td>
              <td><span class="pill pill-blue">{{ i.inquiryType }}</span></td>
              <td style="max-width:280px">{{ i.message || '—' }}</td>
              <td>
                <select [value]="i.status" (change)="updateStatus(i.id, $any($event.target).value)" style="width:auto;padding:5px 8px;font-size:.8rem">
                  @for (s of api.lookupList('INQUIRY_STATUS'); track s.id) { <option [value]="s.optionCode" [selected]="s.optionCode === i.status">{{ s.optionLabel }}</option> }
                </select>
              </td>
              <td><button type="button" class="btn btn-danger btn-sm" (click)="remove(i.id)">Delete</button></td>
            </tr>
          } @empty { <tr><td colspan="7" class="muted">No inquiries yet.</td></tr> }
        </tbody>
      </table>
      <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
    </div>
  `
})
export class InquiriesComponent implements OnInit {
  api = inject(AdminApiService);
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);

  ngOnInit() { this.load(); }
  load() {
    this.api.inquiriesPage(this.limit(), this.offset()).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }
  updateStatus(id: number, status: string) { this.api.updateInquiryStatus(id, status).subscribe(() => this.load()); }
  remove(id: number) { if (confirm(`Delete inquiry #INQ-${id}?`)) this.api.deleteInquiry(id).subscribe(() => this.load()); }
}
