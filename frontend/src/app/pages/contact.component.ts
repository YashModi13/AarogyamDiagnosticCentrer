import { Component, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { ApiService } from '../core/api.service';
import { SiteConfigService } from '../core/site-config.service';
import { APP_CONSTANTS } from '../core/constant';

@Component({
  selector: 'app-contact',
  imports: [ReactiveFormsModule],
  template: `
    <div class="page-banner">
      <div class="container">
        <h1>Contact {{ site.setting('brandName') }} Diagnostic Centre</h1>
        <p>24x7 Customer Support, Home Collection Assistance &amp; Central Reference Lab</p>
      </div>
    </div>

    <div class="container" style="padding:32px 20px">
      <div class="contact-grid">
        <div class="card">
          <h3 style="margin:0 0 12px;color:var(--indigo)">Get in Touch</h3>
          <div class="info-list">
            <div>
              <strong>📍 {{ site.setting('centralLabName') }}</strong>
              <p class="muted">{{ site.setting('centralLabAddress') }}</p>
            </div>
            @if (site.setting('contactPerson')) {
              <div>
                <strong>👤 Centre Contact</strong>
                <p class="muted">{{ site.setting('contactPerson') }}</p>
              </div>
            }
            <div>
              <strong>📞 Booking &amp; Report Helpline</strong>
              <p class="muted"><a [href]="'tel:' + site.setting('phoneHref')">{{ site.setting('phoneDisplay') }}</a> ({{ site.setting('homeTimings') }})</p>
            </div>
            <div>
              <strong>✉️ Email Support</strong>
              <p class="muted"><a [href]="'mailto:' + site.setting('email')">{{ site.setting('email') }}</a></p>
            </div>
            <div>
              <strong>🕖 Sample Collection Timings</strong>
              <p class="muted">Home Collection: {{ site.setting('homeTimings') }} · Walk-in Lab: {{ site.setting('walkinTimings') }}</p>
            </div>
          </div>
        </div>

        <div class="card">
          @if (doneId()) {
            <div style="text-align:center;padding:28px 10px">
              <div style="font-size:2.4rem">✅</div>
              <h3 style="color:var(--indigo);margin:8px 0">Callback Request Submitted!</h3>
              <p class="muted">Ticket <b>#INQ-{{ doneId() }}</b> created. Our care team will call you within 15 minutes.</p>
              <button type="button" class="btn btn-outline-indigo btn-sm" (click)="doneId.set(null)">Send Another Message</button>
            </div>
          } @else {
            <h3 style="margin:0 0 6px;color:var(--indigo)">Request a Free Callback</h3>
            <p class="muted" style="margin:0 0 14px">Have a question about test preparation or home collection? Leave your number.</p>

            <form [formGroup]="form" (ngSubmit)="submit()" style="display:flex;flex-direction:column;gap:12px">
              <div>
                <label>Your Name *</label>
                <input formControlName="name" placeholder="Full Name" />
                @if (show('name')) { <span class="error">Name is required</span> }
              </div>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px">
                <div>
                  <label>Mobile Number *</label>
                  <input formControlName="phone" maxlength="10" placeholder="10-digit Mobile" />
                  @if (show('phone')) { <span class="error">Valid 10-digit mobile required</span> }
                </div>
                <div>
                  <label>City</label>
                  <input formControlName="city" placeholder="e.g. Patan" />
                </div>
              </div>
              <div>
                <label>Email</label>
                <input formControlName="email" type="email" placeholder="Optional" />
              </div>
              <div>
                <label>Your Question / Test Requirement</label>
                <textarea rows="3" formControlName="message" placeholder="Ask about packages, fasting, or home visit timings..."></textarea>
              </div>
              @if (error()) { <span class="error">{{ error() }}</span> }
              <button type="submit" class="btn btn-coral" [disabled]="busy()">{{ busy() ? 'Sending...' : 'Request Callback' }}</button>
            </form>
          }
        </div>
      </div>
    </div>
  `,
  styles: [`
    .page-banner { background: linear-gradient(135deg, var(--navy), var(--indigo)); color: #fff; padding: 34px 0; }
    .page-banner h1 { margin: 0 0 6px; font-size: 1.85rem; }
    .page-banner p { margin: 0; color: rgba(255,255,255,0.84); }
    .contact-grid { display: grid; grid-template-columns: 1fr 1.15fr; gap: 22px; align-items: start; }
    .info-list { display: flex; flex-direction: column; gap: 14px; }
    .info-list p { margin: 4px 0 0; }
    @media (max-width: 820px) { .contact-grid { grid-template-columns: 1fr; } }
  `]
})
export class ContactComponent {
  private fb = inject(FormBuilder);
  private api = inject(ApiService);
  site = inject(SiteConfigService);
  busy = signal(false);
  error = signal('');
  doneId = signal<number | null>(null);

  form = this.fb.nonNullable.group({
    name: ['', Validators.required],
    phone: ['', [Validators.required, Validators.pattern(APP_CONSTANTS.REGEX.MOBILE_10)]],
    email: ['', Validators.email],
    city: [''],
    inquiryType: ['CALLBACK' as const],
    message: ['']
  });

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
      error: () => { this.error.set('Could not send request. Please verify your mobile number.'); this.busy.set(false); }
    });
  }
}
