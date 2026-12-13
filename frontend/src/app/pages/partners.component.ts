import { Component, OnInit, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService, PartnerModel } from '../core/api.service';
import { APP_CONSTANTS } from '../core/constant';

@Component({
  selector: 'app-partners',
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Partner With Aarogyam Diagnostics</h1>
        <p>Join India's automated preventive healthcare network as a Franchise, Collection Partner, or Corporate Wellness Client</p>
      </div>
    </div>

    <div class="container" style="padding:32px 20px">
      <div class="models-grid">
        @for (m of models(); track m.id) {
          <div class="card model-card">
            <span class="badge" [class]="m.badgeStyle">{{ m.badgeLabel }}</span>
            <h3>{{ m.title }}</h3>
            <p class="muted">{{ m.description }}</p>
            <ul>
              @for (item of splitPipe(m.highlights); track item) {
                <li>{{ item }}</li>
              }
            </ul>
          </div>
        }
      </div>

      <div class="card partner-form-card">
        @if (doneId()) {
          <div style="text-align:center;padding:24px">
            <div style="font-size:2.4rem">🤝</div>
            <h3 style="color:var(--indigo);margin:8px 0">Partnership Request Received!</h3>
            <p class="muted">Reference ID: <b>#INQ-{{ doneId() }}</b>. Our business development manager will contact you within 24 hours.</p>
          </div>
        } @else {
          <h3 style="margin:0 0 6px;color:var(--indigo)">Apply to Become a Partner</h3>
          <p class="muted" style="margin:0 0 16px">Fill out the form below and our network onboarding team will reach out.</p>

          <form [formGroup]="form" (ngSubmit)="submit()" class="p-form">
            <div>
              <label>Full Name / Organization *</label>
              <input formControlName="name" placeholder="Your Name or Clinic Name" />
              @if (show('name')) { <span class="error">Name is required</span> }
            </div>
            <div>
              <label>Mobile Number *</label>
              <input formControlName="phone" maxlength="10" placeholder="10-digit Mobile" />
              @if (show('phone')) { <span class="error">Valid 10-digit mobile required</span> }
            </div>
            <div>
              <label>Email</label>
              <input formControlName="email" type="email" placeholder="partner@example.com" />
            </div>
            <div>
              <label>City / District *</label>
              <input formControlName="city" placeholder="e.g. Patan, Mehsana, Ahmedabad" />
            </div>
            <div>
              <label>Partnership Type</label>
              <select formControlName="inquiryType">
                <option value="PARTNER">Franchise / Collection Centre</option>
                <option value="CORPORATE">Corporate Health Camps / B2B Lab</option>
              </select>
            </div>
            <div style="grid-column:1/-1">
              <label>Details / Message</label>
              <textarea rows="3" formControlName="message" placeholder="Tell us about your location, lab/clinic setup, or expected daily sample volume..."></textarea>
            </div>
            @if (error()) { <span class="error" style="grid-column:1/-1">{{ error() }}</span> }
            <div style="grid-column:1/-1">
              <button type="submit" class="btn btn-coral" [disabled]="busy()">{{ busy() ? 'Submitting...' : 'Submit Partner Application' }}</button>
            </div>
          </form>
        }
      </div>
    </div>
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .models-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; margin-bottom: 28px; }
    .model-card h3 { margin: 8px 0; color: var(--navy); }
    .model-card ul { padding-left: 18px; margin: 10px 0 0; color: #334155; font-size: 0.88rem; display: flex; flex-direction: column; gap: 5px; }
    .partner-form-card { max-width: 820px; margin: 0 auto; }
    .p-form { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
    @media (max-width: 900px) { .models-grid { grid-template-columns: 1fr; } }
    @media (max-width: 640px) { .p-form { grid-template-columns: 1fr; } }
  `]
})
export class PartnersComponent implements OnInit {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  models = signal<PartnerModel[]>([]);
  busy = signal(false);
  error = signal('');
  doneId = signal<number | null>(null);

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(APP_CONSTANTS.REGEX.MOBILE_10)]],
    email: ['', Validators.email],
    city: [''],
    inquiryType: ['PARTNER' as 'PARTNER' | 'CORPORATE'],
    message: ['']
  });

  ngOnInit() {
    this.api.sitePartners().subscribe(res => this.models.set(res.models || []));
  }

  splitPipe(raw: string): string[] {
    return raw ? raw.split('|').map(s => s.trim()).filter(Boolean) : [];
  }

  show(c: 'name' | 'phone'): boolean {
    const ctrl = this.form.controls[c];
    return ctrl.invalid && (ctrl.dirty || ctrl.touched);
  }

  submit() {
    if (this.form.invalid) { this.form.markAllAsTouched(); return; }
    this.busy.set(true);
    this.error.set('');
    this.api.submitInquiry(this.form.getRawValue()).subscribe({
      next: res => { this.doneId.set(res.inquiryId); this.busy.set(false); },
      error: () => { this.error.set('Could not submit request. Please check your details.'); this.busy.set(false); }
    });
  }
}
