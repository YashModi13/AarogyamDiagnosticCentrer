import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { ApiService, HealthPackage } from '../core/api.service';
import { CartService } from '../core/cart.service';
import { CurrencyService } from '../core/currency.service';

@Component({
  selector: 'app-packages',
  imports: [RouterLink, FormsModule],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Aarogyam &amp; Wellness Health Packages</h1>
        <p>100% NABL Accredited • Free Home Sample Collection • Digital Reports in 24 Hours</p>
      </div>
    </div>

    <div class="container" style="padding:28px 20px">
      <div class="toolbar">
        <div class="cat-tabs">
          <button type="button" [class.active]="selectedCat() === 'ALL'" (click)="selectedCat.set('ALL')">All Packages</button>
          @for (cat of categories(); track cat) {
            <button type="button" [class.active]="selectedCat() === cat" (click)="selectedCat.set(cat)">
              {{ formatCat(cat) }}
            </button>
          }
        </div>

        <div class="toolbar-right">
          <input [(ngModel)]="searchQuery" placeholder="Filter packages or tests inside..." style="min-width:230px" />
          <select [(ngModel)]="sortBy" style="width:auto">
            <option value="DEFAULT">Sort: Recommended</option>
            <option value="PRICE_ASC">Price: Low to High</option>
            <option value="PRICE_DESC">Price: High to Low</option>
            <option value="PARAMS_DESC">Parameters: Most First</option>
          </select>
        </div>
      </div>

      <div class="pkg-grid">
        @for (p of visiblePackages(); track p.id) {
          <article class="pkg-card">
            <div class="pkg-head">
              <div>
                <div style="display:flex;gap:6px;flex-wrap:wrap">
                  <span class="badge badge-indigo">{{ p.parametersCount }} Parameters</span>
                  @if (p.offerBadge) { <span class="badge badge-gold">{{ p.offerBadge }}</span> }
                </div>
                <h3>{{ p.name }} @if (p.fastingRequired) { <span style="color:var(--coral)">*</span> }</h3>
                <small class="muted">{{ p.idealFor || 'Preventive Health Checkup' }}</small>
              </div>
              <span class="badge badge-teal">{{ p.reportTime }}</span>
            </div>

            <p class="muted" style="margin:0">{{ p.description }}</p>

            <div class="includes-box">
              <strong>Includes:</strong> {{ p.includes }}
            </div>

            <div class="pkg-bottom">
              <div>
                <span class="price">{{ curr.format(p.price) }}</span>
                @if (p.mrp > p.price) {
                  <span class="mrp">{{ curr.format(p.mrp) }}</span>
                  <span class="off-tag">{{ discountPct(p.price, p.mrp) }}% OFF</span>
                }
                <div class="muted" style="font-size:.78rem">
                  {{ p.fastingRequired ? '🍽️ 10–12 hrs fasting required' : '✅ No fasting required' }}
                </div>
              </div>

              <div class="pkg-actions">
                <label class="cmp-lbl">
                  <input type="checkbox" [checked]="cart.compareIds().includes(p.id)" (change)="onToggleCompare(p.id, $event)" />
                  Compare
                </label>
                <div style="display:flex;gap:8px">
                  <button type="button" class="btn btn-indigo-mid btn-sm" (click)="cart.addPackage(p)">
                    {{ cart.isInCart('PACKAGE', p.id) ? '✓ Added' : '+ Cart' }}
                  </button>
                  <a routerLink="/book" [queryParams]="{ type: 'PACKAGE', id: p.id }" class="btn btn-coral btn-sm">Book Now</a>
                </div>
              </div>
            </div>
          </article>
        } @empty {
          <div class="card" style="grid-column:1/-1;text-align:center;padding:36px">
            <p class="muted">No health packages match your filter.</p>
          </div>
        }
      </div>
    </div>

    @if (cart.compareIds().length > 0) {
      <div class="compare-float">
        <span><strong>{{ cart.compareIds().length }}</strong> package(s) selected to compare</span>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-outline-indigo btn-sm" (click)="cart.clearCompare()">Clear</button>
          <button type="button" class="btn btn-coral btn-sm" [disabled]="cart.compareIds().length < 2" (click)="compareOpen.set(true)">
            Compare Now
          </button>
        </div>
      </div>
    }

    @if (compareOpen()) {
      <div class="modal-backdrop" (click)="compareOpen.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <h3 style="margin:0;color:var(--indigo)">Package Comparison</h3>
            <button type="button" class="btn btn-outline-indigo btn-sm" (click)="compareOpen.set(false)">Close</button>
          </div>
          <div style="overflow-x:auto">
            <table class="cmp-table">
              <thead>
                <tr>
                  <th>Attribute</th>
                  @for (p of comparedPackages(); track p.id) { <th>{{ p.name }}</th> }
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>Price</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td><span class="price">{{ curr.format(p.price) }}</span> <span class="mrp">{{ curr.format(p.mrp) }}</span></td>
                  }
                </tr>
                <tr>
                  <td><b>Parameters</b></td>
                  @for (p of comparedPackages(); track p.id) { <td>{{ p.parametersCount }} Tests</td> }
                </tr>
                <tr>
                  <td><b>Fasting</b></td>
                  @for (p of comparedPackages(); track p.id) { <td>{{ p.fastingRequired ? 'Yes' : 'No' }}</td> }
                </tr>
                <tr>
                  <td><b>Includes</b></td>
                  @for (p of comparedPackages(); track p.id) { <td style="font-size:.82rem">{{ p.includes }}</td> }
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .toolbar { display: flex; justify-content: space-between; align-items: center; gap: 14px; flex-wrap: wrap; margin-bottom: 22px; }
    .cat-tabs { display: flex; gap: 8px; flex-wrap: wrap; }
    .cat-tabs button { border: 1px solid var(--border); background: #fff; padding: 7px 14px; border-radius: 999px; font-weight: 600; font-size: 0.84rem; cursor: pointer; color: #334155; }
    .cat-tabs button.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .toolbar-right { display: flex; gap: 10px; align-items: center; flex-wrap: wrap; }
    .pkg-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(340px, 1fr)); gap: 18px; }
    .pkg-card { background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 18px; box-shadow: var(--shadow-sm); display: flex; flex-direction: column; gap: 12px; }
    .pkg-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 10px; }
    .pkg-head h3 { margin: 6px 0 2px; color: var(--navy); font-size: 1.08rem; }
    .includes-box { background: #F8FAFC; border: 1px solid #EEF2F7; border-radius: 10px; padding: 10px 12px; font-size: 0.82rem; color: #475569; flex: 1; }
    .pkg-bottom { border-top: 1px solid #EEF2F7; padding-top: 12px; display: flex; justify-content: space-between; align-items: flex-end; gap: 10px; flex-wrap: wrap; }
    .pkg-actions { display: flex; flex-direction: column; align-items: flex-end; gap: 6px; }
    .cmp-lbl { display: flex; align-items: center; gap: 5px; font-size: 0.8rem; font-weight: 600; color: var(--muted); margin: 0; cursor: pointer; }
    .compare-float { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: var(--navy); color: #fff; padding: 11px 18px; border-radius: 999px; display: flex; align-items: center; gap: 14px; z-index: 65; box-shadow: var(--shadow-lg); font-size: 0.88rem; }
    .cmp-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .cmp-table th, .cmp-table td { border: 1px solid var(--border); padding: 10px; text-align: left; vertical-align: top; }
    .cmp-table th { background: var(--ice); color: var(--indigo); }
  `]
})
export class PackagesComponent implements OnInit {
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  cart = inject(CartService);
  curr = inject(CurrencyService);

  all = signal<HealthPackage[]>([]);
  categories = signal<string[]>([]);
  selectedCat = signal('ALL');
  searchQuery = '';
  sortBy = 'DEFAULT';
  compareOpen = signal(false);

  visiblePackages = computed(() => {
    const cat = this.selectedCat();
    const q = this.searchQuery.trim().toLowerCase();
    let list = this.all().filter(p => (cat === 'ALL' || p.category === cat));
    if (q) {
      list = list.filter(p =>
        p.name.toLowerCase().includes(q) ||
        p.description.toLowerCase().includes(q) ||
        p.includes.toLowerCase().includes(q)
      );
    }
    if (this.sortBy === 'PRICE_ASC') return [...list].sort((a, b) => a.price - b.price);
    if (this.sortBy === 'PRICE_DESC') return [...list].sort((a, b) => b.price - a.price);
    if (this.sortBy === 'PARAMS_DESC') return [...list].sort((a, b) => b.parametersCount - a.parametersCount);
    return list;
  });

  comparedPackages = computed(() => this.all().filter(p => this.cart.compareIds().includes(p.id)));

  ngOnInit() {
    this.route.queryParamMap.subscribe(pm => {
      const cat = pm.get('category');
      if (cat) this.selectedCat.set(cat.toUpperCase());
    });
    this.api.packages().subscribe(list => this.all.set(list));
    this.api.packageCategories().subscribe(cats => this.categories.set(cats));
  }

  formatCat(cat: string): string {
    return cat.charAt(0) + cat.slice(1).toLowerCase();
  }

  discountPct(price: number, mrp: number): number {
    return mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0;
  }

  onToggleCompare(id: number, ev: Event) {
    if (!this.cart.toggleCompare(id)) {
      (ev.target as HTMLInputElement).checked = false;
      alert('You can compare up to 3 packages at a time.');
    }
  }
}
