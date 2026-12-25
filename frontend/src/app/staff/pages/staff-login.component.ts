import { Component, ElementRef, OnDestroy, OnInit, QueryList, ViewChildren, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { retry, throwError, timer } from 'rxjs';
import { AdminApiService } from '../core/admin-api.service';
import { ADMIN_CONSTANTS } from '../../core/constant';

interface OtpChannelOption {
  code: 'EMAIL' | 'SMS' | 'WHATSAPP';
  label: string;
  configured: boolean;
  maskedTarget: string;
}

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

        @if (!otpStep()) {
          <h2>Staff Sign In</h2>
          <p class="muted" style="margin:4px 0 18px">Authorized staff portal for Aarogyam Diagnostic Centre.</p>
          @if (notice()) {
            <div class="info-banner">{{ notice() }}</div>
          }

          <form (ngSubmit)="submitLogin()" class="login-form">
            <div>
              <label>Staff Email ID *</label>
              <input
                [(ngModel)]="username"
                name="username"
                type="email"
                inputmode="email"
                autocomplete="username"
                autocapitalize="none"
                autocorrect="off"
                spellcheck="false"
                required
                placeholder="name@aarogyamdiagnostics.in"
              />
            </div>
            <div>
              <label>Password *</label>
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
              {{ busy() ? 'Signing you in...' : 'Sign In to Staff Console' }}
            </button>
          </form>
        } @else {
          <h2>🔐 Two-Factor Verification</h2>
          <p class="muted" style="margin:4px 0 12px">
            We sent a {{ otpLength() }}-digit OTP via <b>{{ channelLabel(selectedChannel()) }}</b> to <b>{{ maskedTarget() }}</b>.
          </p>

          @if (availableChannels().length > 0) {
            <div class="ch-picker">
              <div class="ch-label">Delivery Channel (switch to resend)</div>
              <div class="ch-grid">
                @for (ch of availableChannels(); track ch.code) {
                  <button
                    type="button"
                    class="ch-btn"
                    [class.active]="selectedChannel() === ch.code"
                    [disabled]="busy() || !ch.configured || (ch.code !== selectedChannel() && cooldownLeft() > 0)"
                    [title]="ch.configured ? ('Send OTP via ' + ch.label + ' to ' + ch.maskedTarget) : (ch.label + ' gateway not configured yet')"
                    (click)="switchAndSendChannel(ch)"
                  >
                    <span class="ch-icon">{{ ch.code === 'EMAIL' ? '✉️' : (ch.code === 'WHATSAPP' ? '💬' : '📱') }}</span>
                    <span class="ch-name">{{ ch.label }}</span>
                    @if (!ch.configured) {
                      <span class="ch-tag">Setup</span>
                    } @else if (selectedChannel() === ch.code) {
                      <span class="ch-tag ok">Sent</span>
                    }
                  </button>
                }
              </div>
            </div>
          }

          @if (otpNotice()) {
            <div class="ok-banner">{{ otpNotice() }}</div>
          }

          <form (ngSubmit)="submitOtp()" class="login-form">
            <div>
              <label>Enter {{ otpLength() }}-Digit Code *</label>
              <div class="otp-boxes" (paste)="onOtpPaste($event)">
                @for (d of otpDigits(); track $index) {
                  <input
                    #otpBox
                    type="text"
                    inputmode="numeric"
                    maxlength="1"
                    autocomplete="one-time-code"
                    class="otp-box"
                    [value]="d"
                    (input)="onDigitInput($event, $index)"
                    (keydown)="onDigitKeydown($event, $index)"
                    [attr.aria-label]="'Digit ' + ($index + 1)"
                  />
                }
              </div>
              <div class="otp-meta">
                <span>Expires in: <b>{{ formatCountdown(expiresLeft()) }}</b></span>
                <button
                  type="button"
                  class="resend-link"
                  (click)="resendOtp(selectedChannel())"
                  [disabled]="busy() || cooldownLeft() > 0"
                >
                  {{ cooldownLeft() > 0 ? ('Resend in ' + cooldownLeft() + 's') : ('Resend via ' + channelLabel(selectedChannel())) }}
                </button>
              </div>
            </div>

            @if (loginError()) {
              <div class="err-banner">{{ loginError() }}</div>
            }

            <button type="submit" class="btn btn-primary" style="width:100%;padding:11px" [disabled]="busy() || expiresLeft() === 0">
              {{ busy() ? 'Verifying code...' : 'Verify OTP & Sign In' }}
            </button>
            <button type="button" class="btn btn-outline" style="width:100%" (click)="backToLogin()" [disabled]="busy()">
              ← Back to Sign In
            </button>
          </form>
        }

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
      max-width: 450px;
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
    .ch-picker { margin-bottom: 12px; }
    .ch-label { font-size: 0.72rem; font-weight: 700; color: #64748B; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 6px; }
    .ch-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 8px; }
    .ch-btn {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 2px;
      padding: 9px 6px;
      border-radius: 10px;
      border: 1.5px solid #CBD5E1;
      background: #F8FAFC;
      color: #1E293B;
      cursor: pointer;
      transition: all 0.15s ease;
    }
    .ch-btn:hover:not(:disabled) { border-color: var(--indigo-mid, #4E47B5); background: #EEF2FF; }
    .ch-btn.active { border-color: var(--indigo); background: #EEF2FF; color: var(--indigo); box-shadow: 0 0 0 2px rgba(78,71,181,0.14); }
    .ch-btn:disabled { opacity: 0.55; cursor: not-allowed; }
    .ch-icon { font-size: 1rem; line-height: 1.2; }
    .ch-name { font-size: 0.78rem; font-weight: 700; }
    .ch-tag { font-size: 0.62rem; font-weight: 700; padding: 1px 6px; border-radius: 999px; background: #E2E8F0; color: #475569; }
    .ch-tag.ok { background: #DCFCE7; color: #166534; }
    .otp-boxes {
      display: grid;
      grid-template-columns: repeat(6, 1fr);
      gap: 8px;
      margin-top: 4px;
    }
    .otp-box {
      width: 100%;
      height: 50px;
      padding: 0;
      text-align: center;
      font-size: 1.35rem;
      font-weight: 800;
      border: 1.5px solid #CBD5E1;
      border-radius: 10px;
      background: #F8FAFC;
      color: #0F172A;
      transition: border-color 0.15s, box-shadow 0.15s;
    }
    .otp-box:focus {
      outline: none;
      border-color: var(--indigo);
      background: #fff;
      box-shadow: 0 0 0 3px rgba(78, 71, 181, 0.18);
    }
    .otp-meta {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 10px;
      font-size: 0.78rem;
      color: #475569;
    }
    .resend-link {
      background: transparent;
      border: 0;
      padding: 0;
      color: var(--indigo);
      font-weight: 700;
      font-size: 0.78rem;
      cursor: pointer;
    }
    .resend-link:disabled { color: #94A3B8; cursor: not-allowed; }
    .err-banner { background: #FEE2E2; color: #991B1B; padding: 8px 10px; border-radius: 8px; font-size: 0.82rem; font-weight: 600; }
    .ok-banner { background: #DCFCE7; color: #166534; padding: 8px 10px; border-radius: 8px; font-size: 0.81rem; font-weight: 600; margin-bottom: 12px; border: 1px solid #86EFAC; }
    .info-banner { background: #FEF3C7; color: #92400E; padding: 9px 11px; border-radius: 8px; font-size: 0.81rem; font-weight: 600; margin-bottom: 12px; border: 1px solid #FDE68A; }
  `]
})
export class StaffLoginComponent implements OnInit, OnDestroy {
  @ViewChildren('otpBox') otpBoxes!: QueryList<ElementRef<HTMLInputElement>>;

  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private api = inject(AdminApiService);
  private msgs = ADMIN_CONSTANTS.MESSAGES;

  username = '';
  password = '';
  busy = signal(false);
  showPassword = signal(false);
  loginError = signal('');
  notice = signal('');

  otpStep = signal(false);
  challengeId = signal('');
  selectedChannel = signal<'EMAIL' | 'SMS' | 'WHATSAPP'>('EMAIL');
  maskedTarget = signal('');
  availableChannels = signal<OtpChannelOption[]>([]);
  otpLength = signal<number>(ADMIN_CONSTANTS.LIMITS.OTP_LENGTH);
  otpDigits = signal<string[]>(Array(ADMIN_CONSTANTS.LIMITS.OTP_LENGTH).fill(''));
  expiresLeft = signal(0);
  cooldownLeft = signal(0);
  otpNotice = signal('');
  private countdownTimer: ReturnType<typeof setInterval> | null = null;

  ngOnInit() {
    const reason = this.route.snapshot.queryParamMap.get('reason');
    if (reason === 'credentials_updated') {
      this.notice.set('Username or password was updated. Your previous session has been deactivated — please sign in with your new credentials.');
    } else if (reason === 'session_expired') {
      this.notice.set('Your active session expired or was deactivated (credentials updated). Please sign in again.');
    }
  }

  ngOnDestroy() {
    this.stopTimer();
  }

  private cleanField(val: string): string {
    return (val || '').replace(/[\u00A0\u200B-\u200D\uFEFF]/g, ' ').trim();
  }

  submitLogin() {
    const user = this.cleanField(this.username);
    const pass = this.cleanField(this.password);
    this.username = user;
    if (!user || !pass) {
      this.loginError.set(this.msgs.LOGIN_FIELDS_REQUIRED);
      return;
    }
    this.busy.set(true);
    this.loginError.set('');
    this.api.login(user, pass).pipe(
      retry({
        count: 2,
        delay: err => {
          const hasAppMessage = typeof err?.error?.message === 'string' && err.error.message.trim().length > 0;
          if (!hasAppMessage && (err?.status === 0 || err?.status === 502 || err?.status === 503 || err?.status === 504)) {
            return timer(2000);
          }
          return throwError(() => err);
        }
      })
    ).subscribe({
      next: res => {
        this.busy.set(false);
        this.password = '';
        if (res?.requiresOtp && res?.challengeId) {
          const len = res.otpLength || ADMIN_CONSTANTS.LIMITS.OTP_LENGTH;
          this.challengeId.set(res.challengeId);
          this.selectedChannel.set(res.channel || 'EMAIL');
          this.maskedTarget.set(res.maskedTarget || res.maskedEmail || user);
          this.availableChannels.set(Array.isArray(res.availableChannels) ? res.availableChannels : []);
          this.otpLength.set(len);
          this.otpDigits.set(Array(len).fill(''));
          this.otpNotice.set(res.message || '');
          this.otpStep.set(true);
          this.startTimers(res.expiresInSeconds || 300, res.resendCooldownSeconds || 30);
          setTimeout(() => this.focusBox(0), 60);
          return;
        }
        this.router.navigateByUrl('/staff');
      },
      error: err => {
        if (err?.status === 0 || err?.status === 502 || err?.status === 503 || err?.status === 504) {
          this.loginError.set(err?.error?.message || this.msgs.LOGIN_SERVER_UNREACHABLE);
        } else {
          this.loginError.set(err?.error?.message || this.msgs.LOGIN_INVALID_CREDS);
        }
        this.busy.set(false);
      }
    });
  }

  onDigitInput(evt: Event, idx: number) {
    const input = evt.target as HTMLInputElement;
    const digit = (input.value || '').replace(/\D/g, '').slice(-1);
    input.value = digit;
    this.otpDigits.update(arr => {
      const next = [...arr];
      next[idx] = digit;
      return next;
    });
    this.loginError.set('');
    if (digit && idx < this.otpLength() - 1) {
      this.focusBox(idx + 1);
    }
    const full = this.otpDigits().join('');
    if (full.length === this.otpLength() && !this.busy()) {
      this.submitOtp();
    }
  }

  onDigitKeydown(evt: KeyboardEvent, idx: number) {
    if (evt.key === 'Backspace' && !this.otpDigits()[idx] && idx > 0) {
      this.focusBox(idx - 1);
    } else if (evt.key === 'ArrowLeft' && idx > 0) {
      this.focusBox(idx - 1);
    } else if (evt.key === 'ArrowRight' && idx < this.otpLength() - 1) {
      this.focusBox(idx + 1);
    }
  }

  onOtpPaste(evt: ClipboardEvent) {
    const pasted = (evt.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, this.otpLength());
    if (!pasted) return;
    evt.preventDefault();
    const next = Array(this.otpLength()).fill('');
    for (let i = 0; i < pasted.length; i++) next[i] = pasted[i];
    this.otpDigits.set(next);
    this.focusBox(Math.min(pasted.length, this.otpLength() - 1));
    if (pasted.length === this.otpLength() && !this.busy()) {
      this.submitOtp();
    }
  }

  private focusBox(idx: number) {
    const el = this.otpBoxes?.toArray()?.[idx]?.nativeElement;
    if (el) el.focus();
  }

  submitOtp() {
    const code = this.otpDigits().join('');
    if (code.length < this.otpLength()) {
      this.loginError.set(this.msgs.LOGIN_OTP_REQUIRED);
      return;
    }
    this.busy.set(true);
    this.loginError.set('');
    this.api.verifyOtp(this.challengeId(), code).subscribe({
      next: () => {
        this.busy.set(false);
        this.stopTimer();
        this.router.navigateByUrl('/staff');
      },
      error: err => {
        this.busy.set(false);
        this.loginError.set(err?.error?.message || this.msgs.LOGIN_OTP_INVALID);
      }
    });
  }

  switchAndSendChannel(ch: OtpChannelOption) {
    if (!ch.configured) {
      this.loginError.set(this.msgs.LOGIN_OTP_CHANNEL_NOT_READY);
      return;
    }
    if (ch.code === this.selectedChannel()) return;
    this.resendOtp(ch.code);
  }

  resendOtp(channel: 'EMAIL' | 'SMS' | 'WHATSAPP') {
    if (this.cooldownLeft() > 0 || !this.challengeId()) return;
    this.busy.set(true);
    this.loginError.set('');
    this.api.resendOtp(this.challengeId(), channel).subscribe({
      next: res => {
        this.busy.set(false);
        this.selectedChannel.set(res?.channel || channel);
        if (res?.maskedTarget) this.maskedTarget.set(res.maskedTarget);
        if (Array.isArray(res?.availableChannels)) this.availableChannels.set(res.availableChannels);
        this.otpDigits.set(Array(this.otpLength()).fill(''));
        this.otpNotice.set(res?.message || '');
        this.startTimers(res?.expiresInSeconds || 300, res?.resendCooldownSeconds || 30);
        setTimeout(() => this.focusBox(0), 60);
      },
      error: err => {
        this.busy.set(false);
        this.loginError.set(err?.error?.message || this.msgs.LOGIN_OTP_RESEND_ERROR);
      }
    });
  }

  backToLogin() {
    this.stopTimer();
    this.otpStep.set(false);
    this.challengeId.set('');
    this.otpDigits.set(Array(this.otpLength()).fill(''));
    this.loginError.set('');
    this.otpNotice.set('');
  }

  channelLabel(code: string): string {
    if (code === 'WHATSAPP') return 'WhatsApp';
    if (code === 'SMS') return 'SMS';
    return 'Email';
  }

  private startTimers(expiresSec: number, cooldownSec: number) {
    this.stopTimer();
    this.expiresLeft.set(Math.max(0, expiresSec));
    this.cooldownLeft.set(Math.max(0, cooldownSec));
    this.countdownTimer = setInterval(() => {
      if (this.expiresLeft() > 0) this.expiresLeft.update(n => n - 1);
      if (this.cooldownLeft() > 0) this.cooldownLeft.update(n => n - 1);
    }, 1000);
  }

  private stopTimer() {
    if (this.countdownTimer) {
      clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  formatCountdown(secs: number): string {
    const m = Math.floor(secs / 60);
    const s = secs % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
}
