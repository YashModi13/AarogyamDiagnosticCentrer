import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, LabTest } from '../core/api.service';
import { CartService } from '../core/cart.service';
import { CurrencyService } from '../core/currency.service';

@Component({
  selector: 'app-tests',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Individual Diagnostic Lab Tests</h1>
        <p>Accurate automated blood, urine, hormone, allergy &amp; vitamin testing with doorstep sample pickup</p>
      </div>
    </div>

    <div class="container" style="padding:28px 20px">
      <div class="search-toolbar">
        <input
          [(ngModel)]="query"
          (input)="onSearch()"
          placeholder="Search tests (e.g. Thyroid, CBC, Vitamin D, HbA1c, Dengue, Allergy)"
        />
        <label class="fast-toggle">
          <input type="checkbox" [(ngModel)]="noFastingOnly" />
          <span>No Fasting Required Only</span>
        </label>
      </div>

      <div class="cat-pills">
        @for (c of categories(); track c) {
          <button type="button" [class.active]="selectedCat() === c" (click)="selectedCat.set(c)">{{ c }}</button>
        }
      </div>

      <div class="tests-grid">
        @for (t of visibleTests(); track t.id) {
          <article class="test-card">
            <div class="tc-top">
              <span class="badge badge-indigo">{{ t.category }}</span>
              <span class="badge badge-teal">{{ t.reportTime }}</span>
            </div>
            <h3>{{ t.name }} @if (t.fastingRequired) { <span style="color:var(--coral)">*</span> }</h3>
            <p class="muted" style="margin:0;flex:1">{{ t.description }}</p>
            <div class="tc-meta">
              <span>🧪 {{ t.sampleType || 'Blood' }}</span>
              <span>•</span>
              <span>{{ t.fastingRequired ? '🍽️ Fasting Req.' : '✅ No Fasting' }}</span>
            </div>
            <div class="tc-foot">
              <span class="price">{{ curr.format(t.price) }}</span>
              <div style="display:flex;gap:8px">
                <button type="button" class="btn btn-outline-indigo btn-sm" (click)="cart.addTest(t)">
                  {{ cart.isInCart('TEST', t.id) ? '✓ Added' : '+ Cart' }}
                </button>
                <a routerLink="/book" [queryParams]="{ type: 'TEST', id: t.id }" class="btn btn-coral btn-sm">Book</a>
              </div>
            </div>
          </article>
        } @empty {
          <div class="card" style="grid-column:1/-1;text-align:center;padding:36px">
            <p class="muted">No lab tests found matching your search.</p>
          </div>
        }
      </div>
    </div>
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .search-toolbar { display: flex; gap: 14px; align-items: center; flex-wrap: wrap; margin-bottom: 16px; }
    .search-toolbar input:first-child { flex: 1; min-width: 240px; }
    .fast-toggle { display: flex; align-items: center; gap: 7px; font-weight: 600; font-size: 0.88rem; margin: 0; cursor: pointer; white-space: nowrap; }
    .cat-pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 22px; }
    .cat-pills button { border: 1px solid var(--border); background: #fff; padding: 6px 14px; border-radius: 999px; font-weight: 600; font-size: 0.84rem; cursor: pointer; color: #334155; }
    .cat-pills button.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .tests-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(290px, 1fr)); gap: 16px; }
    .test-card { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 18px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 9px; }
    .tc-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .test-card h3 { margin: 2px 0 0; color: var(--navy); font-size: 1.02rem; }
    .tc-meta { display: flex; gap: 8px; font-size: 0.8rem; color: var(--muted); }
    .tc-foot { border-top: 1px solid #EEF2F7; padding-top: 12px; display: flex; justify-content: space-between; align-items: center; }
  `]
})
export class TestsComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  cart = inject(CartService);
  curr = inject(CurrencyService);

  tests = signal<LabTest[]>([]);
  dbCategories = signal<string[]>([]);
  query = '';
  selectedCat = signal('All');
  noFastingOnly = false;

  categories = computed(() => ['All', ...this.dbCategories()]);

  visibleTests = computed(() => {
    const cat = this.selectedCat();
    return this.tests().filter(t => {
      const catOk = cat === 'All' || t.category.toLowerCase() === cat.toLowerCase();
      const fastOk = !this.noFastingOnly || !t.fastingRequired;
      return catOk && fastOk;
    });
  });

  ngOnInit() {
    this.api.testCategories().subscribe(cats => this.dbCategories.set(cats));
    this.route.queryParamMap.subscribe(pm => {
      const q = pm.get('q') || '';
      this.query = q;
      this.load(q);
    });
  }

  onSearch() {
    this.load(this.query.trim());
  }

  private load(q: string) {
    this.api.tests(q).subscribe(list => this.tests.set(list));
  }
}
