import { Component, EventEmitter, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ADMIN_CONSTANTS } from '../../core/constant';

export interface PageEvent {
  limit: number;
  offset: number;
}

@Component({
  selector: 'app-paginator',
  imports: [FormsModule],
  template: `
    <div class="pager-bar">
      <div class="pager-info">
        @if (total > 0) {
          Showing <b>{{ startRow() }}–{{ endRow() }}</b> of <b>{{ total }}</b> records
          <span class="muted">(limit={{ limit }}, offset={{ offset }})</span>
        } @else {
          <span class="muted">No records found (limit={{ limit }}, offset={{ offset }})</span>
        }
      </div>

      <div class="pager-controls">
        <label class="limit-wrap">
          <span>Rows:</span>
          <select [ngModel]="limit" (ngModelChange)="changeLimit(+$event)" aria-label="Rows per page">
            @for (opt of pageSizeOptions; track opt) {
              <option [ngValue]="opt">{{ opt }}</option>
            }
          </select>
        </label>

        <div class="pager-btns">
          <button type="button" class="btn btn-outline btn-sm" [disabled]="offset <= 0" (click)="goOffset(0)">« First</button>
          <button type="button" class="btn btn-outline btn-sm" [disabled]="offset <= 0" (click)="goOffset(Math.max(0, offset - limit))">‹ Prev</button>

          @for (p of visiblePages(); track p) {
            <button
              type="button"
              class="btn btn-sm"
              [class.btn-primary]="p === currentPage()"
              [class.btn-outline]="p !== currentPage()"
              (click)="goPage(p)"
            >
              {{ p }}
            </button>
          }

          <button type="button" class="btn btn-outline btn-sm" [disabled]="offset + limit >= total" (click)="goOffset(offset + limit)">Next ›</button>
          <button type="button" class="btn btn-outline btn-sm" [disabled]="offset + limit >= total" (click)="goLast()">Last »</button>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .pager-bar {
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      flex-wrap: wrap;
      padding: 12px 4px 2px;
      margin-top: 8px;
      border-top: 1px solid var(--border);
      font-size: 0.82rem;
      color: var(--text);
    }
    .pager-controls { display: flex; align-items: center; gap: 12px; flex-wrap: wrap; }
    .limit-wrap { display: inline-flex; align-items: center; gap: 6px; margin: 0; font-weight: 600; font-size: 0.8rem; }
    .limit-wrap select { width: auto; padding: 4px 8px; font-size: 0.8rem; }
    .pager-btns { display: inline-flex; align-items: center; gap: 4px; flex-wrap: wrap; }
  `]
})
export class PaginatorComponent {
  @Input() total = 0;
  @Input() limit: number = ADMIN_CONSTANTS.PAGINATION.DEFAULT_LIMIT;
  @Input() offset = 0;
  @Output() pageChange = new EventEmitter<PageEvent>();

  Math = Math;
  pageSizeOptions = ADMIN_CONSTANTS.PAGINATION.PAGE_SIZE_OPTIONS;

  startRow(): number { return this.total === 0 ? 0 : this.offset + 1; }
  endRow(): number { return Math.min(this.total, this.offset + this.limit); }
  totalPages(): number { return Math.max(1, Math.ceil(this.total / Math.max(1, this.limit))); }
  currentPage(): number { return Math.floor(this.offset / Math.max(1, this.limit)) + 1; }

  visiblePages(): number[] {
    const tp = this.totalPages();
    const cur = this.currentPage();
    const start = Math.max(1, cur - 2);
    const end = Math.min(tp, start + 4);
    const adjStart = Math.max(1, end - 4);
    const pages: number[] = [];
    for (let i = adjStart; i <= end; i++) pages.push(i);
    return pages;
  }

  changeLimit(newLimit: number) {
    this.pageChange.emit({ limit: newLimit, offset: 0 });
  }

  goOffset(newOffset: number) {
    this.pageChange.emit({ limit: this.limit, offset: Math.max(0, newOffset) });
  }

  goPage(page: number) {
    this.goOffset((page - 1) * this.limit);
  }

  goLast() {
    const lastOffset = (this.totalPages() - 1) * this.limit;
    this.goOffset(Math.max(0, lastOffset));
  }
}
