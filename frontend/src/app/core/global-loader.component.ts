import { Component, inject } from '@angular/core';
import { LoadingService } from './loading.service';
import { APP_CONSTANTS } from './constant';

@Component({
  selector: 'app-global-loader',
  template: `
    @if (loading.hasActive()) {
      <div class="gl-bar" aria-hidden="true">
        <div class="gl-bar-inner"></div>
      </div>
    }

    @if (loading.isLoading()) {
      <div class="gl-pill" role="status" aria-live="polite">
        <span class="gl-spinner"></span>
        <div class="gl-text">
          <strong>{{ loader.MESSAGE }}</strong>
          <small>{{ loader.SUB_MESSAGE }}</small>
        </div>
      </div>
    }
  `,
  styles: [`
    .gl-bar {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      height: 3px;
      background: rgba(78, 71, 181, 0.16);
      z-index: 9999;
      overflow: hidden;
      pointer-events: none;
    }
    .gl-bar-inner {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 42%;
      background: linear-gradient(90deg, var(--indigo, #2B248C), var(--indigo-mid, #4E47B5), var(--coral, #E53935));
      border-radius: 999px;
      animation: glSlide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    .gl-pill {
      position: fixed;
      top: 72px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9998;
      display: inline-flex;
      align-items: center;
      gap: 12px;
      padding: 10px 18px;
      border-radius: 999px;
      background: var(--surface, #FFFFFF);
      color: var(--text, #0F172A);
      border: 1px solid var(--border, #E2E8F0);
      box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
      pointer-events: none;
      animation: glPop 0.16s ease-out;
    }
    .gl-spinner {
      width: 20px;
      height: 20px;
      border-radius: 50%;
      border: 2.5px solid rgba(78, 71, 181, 0.22);
      border-top-color: var(--indigo-mid, #4E47B5);
      animation: glSpin 0.72s linear infinite;
      flex-shrink: 0;
    }
    .gl-text {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
    }
    .gl-text strong {
      font-size: 0.84rem;
      color: var(--text, #0F172A);
    }
    .gl-text small {
      font-size: 0.71rem;
      color: var(--muted, #64748B);
    }
    @keyframes glSlide {
      0% { left: -45%; }
      100% { left: 105%; }
    }
    @keyframes glSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes glPop {
      from { opacity: 0; transform: translate(-50%, -6px) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
  `]
})
export class GlobalLoaderComponent {
  loading = inject(LoadingService);
  loader = APP_CONSTANTS.LOADER;
}
