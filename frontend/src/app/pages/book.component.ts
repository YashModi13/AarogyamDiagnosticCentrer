import { Component, OnInit, effect, inject, signal } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { FormBuilder, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, BookingResponse, HealthPackage, LabTest } from '../core/api.service';
import { CartService } from '../core/cart.service';
import { CurrencyService } from '../core/currency.service';
import { SiteConfigService } from '../core/site-config.service';
import { NotificationService } from '../core/notification.service';
import { APP_CONSTANTS } from '../core/constant';

@Component({
  selector: 'app-book',
  imports: [ReactiveFormsModule, FormsModule, RouterLink],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Book Home Sample Collection</h1>
        <p>Book Now, Pay Later • Free Home Collection • Select slot in under 60 seconds</p>
      </div>
    </div>

    <div class="container" style="padding:28px 20px">
      @if (done()) {
        <div class="card receipt-card">
          <div style="font-size:2.6rem">✅</div>
          <h2 style="margin:6px 0;color:var(--indigo)">Booking Confirmed!</h2>
          <p class="muted" style="margin:0 0 16px">Thank you for choosing {{ site.setting('brandName') }} Diagnostic Centre.</p>

          <div class="receipt-grid">
            <div><span>Booking ID</span><strong>#{{ done()!.bookingId }}</strong></div>
            <div><span>Status</span><strong style="color:#059669">{{ done()!.status }}</strong></div>
            <div><span>Preferred Date</span><strong>{{ done()!.preferredDate }}</strong></div>
            <div><span>Collection Slot</span><strong>{{ done()!.timeSlot }}</strong></div>
          </div>

          <p class="muted" style="margin:16px 0">
            Save your Booking ID <b>#{{ done()!.bookingId }}</b> to track phlebotomist arrival and download reports.
          </p>

          <div style="display:flex;gap:10px;justify-content:center;flex-wrap:wrap">
            <a routerLink="/reports" [queryParams]="{ bookingId: done()!.bookingId }" class="btn btn-indigo">Track My Booking</a>
            <a routerLink="/" class="btn btn-outline-indigo">Back to Home</a>
          </div>
        </div>
      } @else {
        <div class="checkout-layout">
          <form class="card form-card" [formGroup]="form" (ngSubmit)="submit()">
            <div class="form-head">
              <h3>Patient &amp; Collection Details</h3>
              <span class="badge badge-teal">Free Home Collection</span>
            </div>

            @if (!usingCart()) {
              <div class="two-col">
                <div>
                  <label>Booking Type</label>
                  <select formControlName="itemType" (change)="onTypeChange()">
                    <option value="PACKAGE">Health Checkup Package</option>
                    <option value="TEST">Individual Lab Test</option>
                  </select>
                </div>
                <div>
                  <label>Select {{ form.controls.itemType.value === 'PACKAGE' ? 'Package' : 'Test' }} *</label>
                  <select formControlName="itemId" (change)="recheckPromo()">
                    @if (form.controls.itemType.value === 'PACKAGE') {
                      @for (p of packages(); track p.id) {
                        <option [ngValue]="p.id">{{ p.name }} ({{ p.parametersCount }} Tests) — {{ curr.format(p.price) }}</option>
                      }
                    } @else {
                      @for (t of tests(); track t.id) {
                        <option [ngValue]="t.id">{{ t.name }} — {{ curr.format(t.price) }}</option>
                      }
                    }
                  </select>
                </div>
              </div>
            }

            <div class="two-col">
              <div>
                <label>Patient Full Name *</label>
                <input formControlName="patientName" placeholder="e.g. Rajesh Patel" />
                @if (showErr('patientName')) { <span class="error">Patient name is required</span> }
              </div>
              <div>
                <label>Mobile Number (10 digits) *</label>
                <input formControlName="phone" maxlength="10" placeholder="e.g. 9876543210" />
                @if (showErr('phone')) { <span class="error">Enter a valid 10-digit Indian mobile number</span> }
              </div>
            </div>

            <div class="two-col">
              <div>
                <label>Email (for Smart PDF Report)</label>
                <input formControlName="email" type="email" placeholder="name@example.com" />
                @if (showErr('email')) { <span class="error">Enter a valid email address</span> }
              </div>
              <div>
                <label>Number of Patients / Family Members</label>
                <select formControlName="patientCount" (change)="recheckPromo()">
                  @for (pc of site.lookupList('PATIENT_COUNT'); track pc.id) {
                    <option [ngValue]="+pc.optionCode">{{ pc.optionLabel }}</option>
                  }
                </select>
              </div>
            </div>

            <div class="three-col">
              <div>
                <label>Preferred Date *</label>
                <input type="date" formControlName="preferredDate" [min]="today" />
              </div>
              <div>
                <label>Time Slot *</label>
                <select formControlName="timeSlot">
                  @for (sl of site.slots(); track sl.id) {
                    <option [value]="sl.slotValue">{{ sl.slotLabel }}</option>
                  }
                </select>
              </div>
              <div>
                <label>6-Digit Pincode *</label>
                <input formControlName="pincode" maxlength="6" placeholder="e.g. 384265" />
                @if (showErr('pincode')) { <span class="error">Enter a valid 6-digit pincode</span> }
              </div>
            </div>

            <div class="visit-toggle">
              <label class="radio-pill">
                <input type="radio" formControlName="homeCollection" [value]="true" />
                <span>🏠 Free Home Sample Collection</span>
              </label>
              <label class="radio-pill">
                <input type="radio" formControlName="homeCollection" [value]="false" />
                <span>🏥 Visit Nearest Aarogyam Centre</span>
              </label>
            </div>

            <div>
              <label>Complete Address / Landmark</label>
              <textarea rows="3" formControlName="address" placeholder="Flat / House No, Building, Area, City"></textarea>
            </div>

            <div>
              <label>Payment Option</label>
              <select formControlName="paymentMode">
                @for (pm of site.lookupList('PAYMENT_MODE'); track pm.id) {
                  <option [value]="pm.optionCode">{{ pm.optionLabel }}</option>
                }
              </select>
            </div>

            @if (error()) { <span class="error">{{ error() }}</span> }

            <button type="submit" class="btn btn-coral" style="padding:13px;font-size:1rem" [disabled]="busy()">
              {{ busy() ? 'Confirming Booking...' : 'Confirm Booking (' + curr.format(finalTotal()) + ')' }}
            </button>
          </form>

          <!-- Order Summary + Dynamic Promo Offers Sidebar -->
          <aside class="card summary-card">
            <h3 style="margin:0 0 12px;color:var(--indigo)">Booking Summary</h3>

            @if (usingCart()) {
              <div class="sum-list">
                @for (item of cart.items(); track item.type + '-' + item.id) {
                  <div class="sum-row">
                    <div>
                      <strong>{{ item.name }}</strong>
                      <small class="muted">Qty: {{ item.quantity }} · {{ item.fastingRequired ? 'Fasting Req.*' : 'No Fasting' }}</small>
                    </div>
                    <span class="tabular"><b>{{ curr.format(item.price * item.quantity) }}</b></span>
                  </div>
                }
              </div>
            } @else {
              <div class="sum-row">
                <div>
                  <strong>{{ selectedSingleName() }}</strong>
                  <small class="muted">Single Selection</small>
                </div>
                <span class="tabular"><b>{{ curr.format(selectedSinglePrice()) }}</b></span>
              </div>
            }

            <div class="promo-box">
              <label style="font-size:.82rem">Apply Offer / Promo Code</label>
              <div style="display:flex;gap:6px">
                <input [(ngModel)]="promoInput" placeholder="Enter promo code" style="text-transform:uppercase" />
                <button type="button" class="btn btn-indigo btn-sm" (click)="applyPromo(promoInput)">Apply</button>
              </div>
              @if (promoFeedback()) {
                <small [style.color]="promoDiscount() > 0 ? '#059669' : 'var(--coral)'" style="display:block;margin-top:4px;font-weight:600">
                  {{ promoFeedback() }}
                </small>
              }
              @if (site.offers().length > 0) {
                <div class="offer-list-mini">
                  @for (o of site.offers(); track o.id) {
                    <button type="button" (click)="applyPromo(o.code)">
                      <b>{{ o.code }}</b> · {{ o.badgeText }}
                    </button>
                  }
                </div>
              }
            </div>

            <hr style="border:0;border-top:1px solid var(--border);margin:14px 0" />
            <div class="sum-line">
              <span>Patients</span>
              <span>× {{ form.controls.patientCount.value }}</span>
            </div>
            <div class="sum-line">
              <span>Subtotal</span>
              <span class="tabular">{{ curr.format(subtotalTotal()) }}</span>
            </div>
            @if (promoDiscount() > 0) {
              <div class="sum-line" style="color:#059669;font-weight:700">
                <span>Promo Discount ({{ appliedCode() }})</span>
                <span class="tabular">− {{ curr.format(promoDiscount()) }}</span>
              </div>
            }
            <div class="sum-line">
              <span>Home Collection Charges</span>
              <span style="color:#059669;font-weight:700">FREE</span>
            </div>
            <div class="sum-line total">
              <span>Total Payable</span>
              <span class="tabular">{{ curr.format(finalTotal()) }}</span>
            </div>

            <div class="trust-box">
              <p>✔ 100% NABL Accredited Automated Labs</p>
              <p>✔ Tamper-proof Barcoded Vacutainers</p>
              <p>✔ Pay after sample collection</p>
            </div>
          </aside>
        </div>
      }
    </div>
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .checkout-layout { display: grid; grid-template-columns: 1.6fr 1fr; gap: 22px; align-items: start; }
    .form-card { display: flex; flex-direction: column; gap: 14px; }
    .form-head { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid var(--border); padding-bottom: 12px; }
    .form-head h3 { margin: 0; color: var(--indigo); }
    .two-col { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
    .three-col { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 12px; }
    .visit-toggle { display: flex; gap: 12px; flex-wrap: wrap; }
    .radio-pill { display: flex; align-items: center; gap: 8px; background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 10px 14px; margin: 0; cursor: pointer; flex: 1; }
    .summary-card { position: sticky; top: 118px; }
    .sum-list { display: flex; flex-direction: column; gap: 10px; }
    .sum-row { display: flex; justify-content: space-between; gap: 10px; align-items: flex-start; font-size: 0.9rem; }
    .sum-row div { display: flex; flex-direction: column; }
    .promo-box { margin-top: 14px; padding-top: 12px; border-top: 1px dashed var(--border); }
    .offer-list-mini { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
    .offer-list-mini button { border: 1px dashed var(--indigo-mid); background: var(--lavender); color: var(--indigo); font-size: 0.74rem; padding: 4px 8px; border-radius: 7px; cursor: pointer; }
    .sum-line { display: flex; justify-content: space-between; font-size: 0.9rem; margin-bottom: 6px; color: #334155; }
    .sum-line.total { font-size: 1.12rem; font-weight: 800; color: var(--navy); padding-top: 8px; border-top: 1px dashed var(--border); }
    .trust-box { background: var(--ice); border-radius: 10px; padding: 12px; margin-top: 14px; font-size: 0.82rem; color: var(--indigo); font-weight: 600; }
    .trust-box p { margin: 4px 0; }
    .receipt-card { max-width: 560px; margin: 20px auto; text-align: center; padding: 32px; }
    .receipt-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 14px; text-align: left; }
    .receipt-grid div { display: flex; flex-direction: column; }
    .receipt-grid span { font-size: 0.76rem; color: var(--muted); }
    @media (max-width: 920px) {
      .checkout-layout { grid-template-columns: 1fr; }
      .two-col, .three-col { grid-template-columns: 1fr; }
    }
  `]
})
export class BookComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  private route = inject(ActivatedRoute);
  cart = inject(CartService);
  curr = inject(CurrencyService);
  site = inject(SiteConfigService);
  notif = inject(NotificationService);

  packages = signal<HealthPackage[]>([]);
  tests = signal<LabTest[]>([]);
  usingCart = signal(false);
  busy = signal(false);
  error = signal('');
  done = signal<BookingResponse | null>(null);
  today = new Date().toISOString().slice(0, 10);

  promoInput = this.cart.selectedPromoCode();
  appliedCode = signal('');
  promoDiscount = signal(0);
  promoFeedback = signal('');

  form = this.fb.nonNullable.group({
    itemType: ['PACKAGE' as 'TEST' | 'PACKAGE', Validators.required],
    itemId: [0, [Validators.required, Validators.min(1)]],
    patientName: ['', [Validators.required, Validators.maxLength(120)]],
    phone: ['', [Validators.required, Validators.pattern(APP_CONSTANTS.REGEX.MOBILE_10)]],
    email: ['', Validators.email],
    patientCount: [1, [Validators.required, Validators.min(1), Validators.max(10)]],
    preferredDate: [this.today, Validators.required],
    timeSlot: ['', Validators.required],
    pincode: ['', [Validators.required, Validators.pattern(APP_CONSTANTS.REGEX.PINCODE_6)]],
    homeCollection: [true],
    address: [''],
    paymentMode: ['']
  });

  constructor() {
    effect(() => {
      const locPin = this.cart.location().pincode;
      if (locPin && !this.form.controls.pincode.value) {
        this.form.patchValue({ pincode: locPin });
      }
      const slots = this.site.slots();
      if (slots.length > 0 && !this.form.controls.timeSlot.value) {
        this.form.patchValue({ timeSlot: slots[0].slotValue });
      }
      const pay = this.site.defaultLookupCode('PAYMENT_MODE');
      if (pay && !this.form.controls.paymentMode.value) {
        this.form.patchValue({ paymentMode: pay });
      }
    });
  }

  selectedSinglePrice(): number {
    const type = this.form.controls.itemType.value;
    const id = Number(this.form.controls.itemId.value);
    if (type === 'PACKAGE') return Number(this.packages().find(p => p.id === id)?.price || 0);
    return Number(this.tests().find(t => t.id === id)?.price || 0);
  }

  selectedSingleName(): string {
    const type = this.form.controls.itemType.value;
    const id = Number(this.form.controls.itemId.value);
    if (type === 'PACKAGE') return this.packages().find(p => p.id === id)?.name || 'Selected Health Package';
    return this.tests().find(t => t.id === id)?.name || 'Selected Lab Test';
  }

  subtotalTotal(): number {
    const count = Number(this.form.controls.patientCount.value || 1);
    if (this.usingCart()) return this.cart.totalPrice() * count;
    return this.selectedSinglePrice() * count;
  }

  finalTotal(): number {
    return Math.max(0, this.subtotalTotal() - this.promoDiscount());
  }

  ngOnInit() {
    this.api.packages().subscribe(list => {
      this.packages.set(list);
      if (this.form.controls.itemType.value === 'PACKAGE' && list.length > 0 && !this.route.snapshot.queryParamMap.get('id')) {
        this.form.patchValue({ itemId: list[0].id });
      }
      if (this.promoInput) this.applyPromo(this.promoInput);
    });
    this.api.tests().subscribe(list => this.tests.set(list));

    this.route.queryParamMap.subscribe(pm => {
      const mode = pm.get('mode');
      const type = pm.get('type');
      const id = pm.get('id');
      if (mode === 'cart' && this.cart.items().length > 0) {
        this.usingCart.set(true);
      } else if ((type === 'TEST' || type === 'PACKAGE') && id) {
        this.usingCart.set(false);
        this.form.patchValue({ itemType: type, itemId: Number(id) });
      } else if (this.cart.items().length > 0 && !type) {
        this.usingCart.set(true);
      }
    });
  }

  onTypeChange() {
    const type = this.form.controls.itemType.value;
    if (type === 'PACKAGE' && this.packages().length > 0) {
      this.form.patchValue({ itemId: this.packages()[0].id });
    } else if (type === 'TEST' && this.tests().length > 0) {
      this.form.patchValue({ itemId: this.tests()[0].id });
    }
    this.recheckPromo();
  }

  recheckPromo() {
    if (this.appliedCode()) this.applyPromo(this.appliedCode());
  }

  applyPromo(code: string) {
    const clean = code.trim().toUpperCase();
    this.promoInput = clean;
    if (!clean) {
      this.appliedCode.set('');
      this.promoDiscount.set(0);
      this.promoFeedback.set('');
      return;
    }
    this.api.validateOffer(clean, this.subtotalTotal()).subscribe({
      next: res => {
        if (res.valid) {
          this.appliedCode.set(res.code || clean);
          this.promoDiscount.set(Number(res.discountAmount || 0));
          this.promoFeedback.set(res.message);
          this.cart.setPromoCode(res.code || clean);
        } else {
          this.appliedCode.set('');
          this.promoDiscount.set(0);
          this.promoFeedback.set(res.message);
        }
      },
      error: () => this.promoFeedback.set('Could not validate promo code.')
    });
  }

  showErr(ctrl: 'patientName' | 'phone' | 'email' | 'pincode'): boolean {
    const c = this.form.controls[ctrl];
    return c.invalid && (c.dirty || c.touched);
  }

  submit() {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    this.busy.set(true);
    this.error.set('');
    const raw = this.form.getRawValue();
    const isCart = this.usingCart() && this.cart.items().length > 0;
    const summary = isCart
      ? this.cart.items().map(i => `${i.name} (x${i.quantity})`).join(', ')
      : `${this.selectedSingleName()} (x${raw.patientCount})`;

    this.api.book({
      patientName: raw.patientName,
      phone: raw.phone,
      email: raw.email || undefined,
      address: raw.address || undefined,
      pincode: raw.pincode,
      itemType: isCart ? 'CART' : raw.itemType,
      itemId: isCart ? this.cart.items()[0].id : Number(raw.itemId),
      preferredDate: raw.preferredDate,
      timeSlot: raw.timeSlot,
      homeCollection: raw.homeCollection,
      itemsSummary: summary.slice(0, 990),
      totalAmount: this.finalTotal(),
      discountAmount: this.promoDiscount(),
      promoCode: this.appliedCode() || undefined,
      patientCount: raw.patientCount,
      paymentMode: raw.paymentMode
    }).subscribe({
      next: res => {
        this.done.set(res);
        this.busy.set(false);
        this.notif.setCustomerPhone(raw.phone);
        this.cart.setPromoCode('');
        if (isCart) this.cart.clear();
      },
      error: () => {
        this.error.set('Could not submit booking. Please check your details and try again.');
        this.busy.set(false);
      }
    });
  }
}
