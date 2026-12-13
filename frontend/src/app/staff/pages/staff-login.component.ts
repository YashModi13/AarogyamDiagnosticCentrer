import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { retry, throwError, timer } from 'rxjs';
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
        <p class="muted" style="margin:4px 0 18px">Authorized staff portal for Aarogyam Diagnostic Centre.</p>
        @if (notice()) {
          <div class="info-banner">{{ notice() }}</div>
        }

        <form (ngSubmit)="submitLogin()" class="login-form">
          <div>
            <label>Staff Username / Email</label>
            <input
              [(ngModel)]="username"
              name="username"
              type="text"
              inputmode="email"
              autocomplete="username"
              autocapitalize="none"
              autocorrect="off"
              spellcheck="false"
              required
              placeholder="Enter staff username or email"
            />
          </div>
          <div>
            <label>Password</label>
            <div class="pwd-wrap">
              <input
                [(ngModel)]="password"
                name="password"
                [type]="showPassword() ? 'text' : 'password'"
                autocomplete="current-password"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                required
                placeholder="Enter staff password"
                style="padding-right:42px;width:100%"
              />
              <button
                type="button"
                class="pwd-eye-btn"
                (click)="showPassword.set(!showPassword())"
                [attr.aria-label]="showPassword() ? 'Hide password' : 'Show password'"
              >
                @if (showPassword()) {
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/>
                    <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/>
                    <path d="M14.12 14.12a3 3 0 1 1-4.24-4.24"/>
                    <line x1="1" y1="1" x2="23" y2="23"/>
                  </svg>
                } @else {
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                }
              </button>
            </div>
          </div>
          @if (loginError()) {
            <div class="err-banner">{{ loginError() }}</div>
          }
          <button type="submit" class="btn btn-primary" style="width:100%;padding:11px" [disabled]="busy()">
            {{ busy() ? 'Signing in...' : 'Sign In to Staff Console' }}
          </button>
        </form>

        <div style="text-align:center;margin-top:16px">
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
    .pwd-wrap { position: relative; display: flex; align-items: center; }
    .pwd-eye-btn {
      position: absolute;
      right: 10px;
      background: transparent;
      border: 0;
      padding: 4px;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: #64748B;
      cursor: pointer;
    }
    .pwd-eye-btn:hover { color: #0F172A; }
    .err-banner { background: #FEE2E2; color: #991B1B; padding: 8px 10px; border-radius: 8px; font-size: 0.82rem; font-weight: 600; }
    .info-banner { background: #FEF3C7; color: #92400E; padding: 9px 11px; border-radius: 8px; font-size: 0.81rem; font-weight: 600; margin-bottom: 12px; border: 1px solid #FDE68A; }
  `]
})
export class StaffLoginComponent implements OnInit {
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(AdminApiService);
  username = '';
  password = '';
  busy = signal(false);
  showPassword = signal(false);
  loginError = signal('');
  notice = signal('');

  ngOnInit() {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'credentials_updated') {
      this.notice.set('Username or password was updated. Your previous session has been deactivated — please sign in with your new credentials.');
    } else if (reason === 'session_expired') {
      this.notice.set('Your active session expired or was deactivated (credentials updated). Please sign in again.');
    }
  }

  private cleanField(val: string): string {
    return (val || '').replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ').trim();
  }

  submitLogin() {
    const user = this.cleanField(this.username);
    const pass = this.cleanField(this.password);
    this.username = user;
    if (!user || !pass) {
      this.loginError.set('Please enter both username/email and password.');
      return;
    }
    this.busy.set(true);
    this.loginError.set('');
    this.api.login(user, pass).pipe(
      retry({
        count: 2,
        delay: err => {
          if (err?.status === 0 || err?.status === 502 || err?.status === 503 || err?.status === 504) {
            return timer(2000);
          }
          return throwError(() => err);
        }
      })
    ).subscribe({
      next: () => {
        this.busy.set(false);
        this.password = '';
        this.router.navigateByUrl('/staff');
      },
      error: err => {
        if (err?.status === 0 || err?.status === 502 || err?.status === 503 || err?.status === 504) {
          this.loginError.set('Unable to reach server (starting up or network issue). Wait 5 seconds and tap Sign In again.');
        } else {
          this.loginError.set(err?.error?.message || 'Invalid credentials or inactive account.');
        }
        this.busy.set(false);
      }
    });
  }
}
