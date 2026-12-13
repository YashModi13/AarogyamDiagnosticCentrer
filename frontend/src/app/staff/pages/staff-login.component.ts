import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterLink } from '@angular/router';
import { AdminApiService } from '../core/admin-api.service';

@Component({
  selector: 'app-staff-login',
  imports: [FormsModule, RouterLink],
  template: `
    <div class="login-screen">
      <div class="login-card">
        <div class="login-brand">
          <span class="lb-title">AAROGYAM</span>
          <span class="lb-sub">STAFF &amp; ADMIN CONSOLE</span>
        </div>
        <h2>Staff Sign In</h2>
        <p class="muted" style="margin:4px 0 18px">Role-based portal for Super Admin, Admin, Phlebotomist, Lab Technician &amp; Pathologist.</p>

        <form (ngSubmit)="submitLogin()" class="login-form">
          <div>
            <label>Staff Username / Email</label>
            <input [(ngModel)]="username" name="username" required placeholder="admin@aarogyamdiagnostics.in" />
          </div>
          <div>
            <label>Password</label>
            <input [(ngModel)]="password" name="password" type="password" required placeholder="Enter staff password" />
          </div>
          @if (loginError()) {
            <div class="err-banner">{{ loginError() }}</div>
          }
          <button type="submit" class="btn btn-primary" style="width:100%;padding:11px" [disabled]="busy()">
            {{ busy() ? 'Signing in...' : 'Sign In to Staff Console' }}
          </button>
        </form>

        <div class="cred-hint">
          <small><b>Super Admin:</b> admin&#64;aarogyamdiagnostics.in / Admin&#64;123</small>
          <small><b>Staff Roles (Staff&#64;123):</b> manager&#64;, phlebo&#64;, tech&#64;, patho&#64;aarogyamdiagnostics.in</small>
        </div>

        <div style="text-align:center;margin-top:14px">
          <a routerLink="/" class="muted" style="font-size:.82rem;text-decoration:underline">← Back to Aarogyam Public Website</a>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .login-screen {
      min-height: 100vh;
      background: linear-gradient(135deg, #0F172A 0%, #1E293B 55%, #2B248C 100%);
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 20px;
    }
    .login-card {
      background: #fff;
      border-radius: 16px;
      padding: 32px;
      width: 100%;
      max-width: 440px;
      box-shadow: 0 24px 60px rgba(0,0,0,0.35);
    }
    .login-brand {
      display: inline-flex;
      flex-direction: column;
      border: 2px solid var(--coral);
      border-radius: 8px;
      padding: 4px 10px;
      margin-bottom: 14px;
    }
    .lb-title { font-weight: 800; color: var(--indigo); font-size: 1.05rem; letter-spacing: 0.04em; }
    .lb-sub { font-size: 0.58rem; font-weight: 800; color: var(--coral); letter-spacing: 0.1em; }
    .login-form { display: flex; flex-direction: column; gap: 13px; }
    .err-banner { background: #FEE2E2; color: #991B1B; padding: 8px 10px; border-radius: 8px; font-size: 0.82rem; font-weight: 600; }
    .cred-hint { margin-top: 16px; padding: 10px; background: #F8FAFC; border: 1px dashed #CBD5E1; border-radius: 8px; color: #475569; display: flex; flex-direction: column; gap: 4px; font-size: 0.78rem; }
  `]
})
export class StaffLoginComponent {
  private router = inject(Router);
  private api = inject(AdminApiService);
  username = '';
  password = '';
  busy = signal(false);
  loginError = signal('');

  submitLogin() {
    this.busy.set(true);
    this.loginError.set('');
    this.api.login(this.username, this.password).subscribe({
      next: () => {
        this.busy.set(false);
        this.password = '';
        this.router.navigateByUrl('/staff');
      },
      error: err => {
        this.loginError.set(err?.error?.message || 'Invalid credentials or inactive account.');
        this.busy.set(false);
      }
    });
  }
}
