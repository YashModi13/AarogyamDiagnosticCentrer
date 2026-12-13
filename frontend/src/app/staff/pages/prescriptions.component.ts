import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';
import { PageEvent, PaginatorComponent } from '../core/paginator.component';

@Component({
  selector: 'app-prescriptions',
  imports: [FormsModule, PaginatorComponent],
  template: `
    <div class="page-head">
      <div>
        <h2>Uploaded Prescriptions (orders.prescription_request)</h2>
        <p class="muted">Preview uploaded JPG/PNG/PDF prescriptions, add advisor notes, and update status</p>
      </div>
      <button type="button" class="btn btn-outline btn-sm" (click)="load()">↻ Refresh</button>
    </div>

    <div class="card table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>ID</th>
            <th>Patient</th>
            <th>Pincode</th>
            <th>Uploaded File</th>
            <th>Advisor Notes</th>
            <th>Status</th>
            <th>Actions</th>
          </tr>
        </thead>
        <tbody>
          @for (rx of list(); track rx.id) {
            <tr>
              <td><b>#RX-{{ rx.id }}</b></td>
              <td><strong>{{ rx.patientName }}</strong><br><small class="muted">{{ rx.phone }} {{ rx.email ? '· ' + rx.email : '' }}</small></td>
              <td>{{ rx.pincode }}</td>
              <td>
                <a [href]="api.prescriptionFileUrl(rx.id)" target="_blank" rel="noopener" class="btn btn-outline btn-sm">
                  📎 {{ rx.fileName }} ({{ Math.round((rx.fileSize || 0) / 1024) }} KB) ↗
                </a>
              </td>
              <td>
                <input [(ngModel)]="rx.notes" (blur)="save(rx)" placeholder="Add advisor notes..." style="min-width:180px" />
              </td>
              <td>
                <select [(ngModel)]="rx.status" (change)="save(rx)" style="width:auto;padding:5px 8px;font-size:.8rem">
                  @for (s of api.lookupList('RX_STATUS'); track s.id) { <option [value]="s.optionCode">{{ s.optionLabel }}</option> }
                </select>
              </td>
              <td>
                @if (api.hasAction('DELETE_PRESCRIPTION')) {
                  <button type="button" class="btn btn-danger btn-sm" (click)="remove(rx.id)">Delete</button>
                } @else {
                  <span class="muted" style="font-size:.75rem">Review Only</span>
                }
              </td>
            </tr>
          } @empty { <tr><td colspan="7" class="muted">No prescription uploads yet.</td></tr> }
        </tbody>
      </table>
      <app-paginator [total]="total()" [limit]="limit()" [offset]="offset()" (pageChange)="onPage($event)" />
    </div>
  `
})
export class PrescriptionsComponent implements OnInit {
  api = inject(AdminApiService);
  Math = Math;
  list = signal<any[]>([]);
  total = signal(0);
  limit = signal<number>(ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT);
  offset = signal(0);

  ngOnInit() { this.load(); }
  load() {
    this.api.prescriptionsPage(this.limit(), this.offset()).subscribe(res => {
      this.list.set(res.items);
      this.total.set(res.total);
    });
  }
  onPage(e: PageEvent) { this.limit.set(e.limit); this.offset.set(e.offset); this.load(); }
  save(rx: any) { this.api.updatePrescriptionStatus(rx.id, rx.status, rx.notes).subscribe(); }
  remove(id: number) { if (confirm(`Delete prescription #RX-${id}?`)) this.api.deletePrescription(id).subscribe(() => this.load()); }
}
