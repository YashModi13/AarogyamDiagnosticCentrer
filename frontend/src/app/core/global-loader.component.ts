import { Component, inject } from '@angular/core';
import { LoadingService } from './loading.service';

@Component({
  selector: 'app-global-loader',
  template: `
    @if (loading.hasActive()) {
      <div class="gl-bar" aria-hidden="true">
        <div class="gl-bar-inner"></div>
      </div>
    }

    @if (loading.isLoading()) {
      <div class="gl-chip" role="status" aria-live="polite">
        <span class="gl-spinner" aria-hidden="true">
          <span class="gl-dot"></span>
        </span>
        <div class="gl-copy">
          <strong>{{ loading.currentMessage() }}</strong>
          <small>{{ loading.currentSubMessage() }}</small>
        </div>
        @if (loading.activeCount() > 1) {
          <span class="gl-badge">{{ loading.activeCount() }}</span>
        }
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
      background: rgba(78, 71, 181, 0.14);
      z-index: 10000;
      overflow: hidden;
      pointer-events: none;
    }
    .gl-bar-inner {
      position: absolute;
      top: 0;
      bottom: 0;
      width: 38%;
      background: linear-gradient(90deg, transparent 0%, #4E47B5 35%, #818CF8 65%, #E53935 100%);
      border-radius: 999px;
      box-shadow: 0 0 12px rgba(78, 71, 181, 0.65);
      animation: glSlide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    .gl-chip {
      position: fixed;
      bottom: 22px;
      right: 22px;
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 12px;
      min-width: 220px;
      max-width: min(320px, calc(100vw - 32px));
      padding: 11px 16px;
      border-radius: 14px;
      background: rgba(15, 23, 42, 0.9);
      color: #F8FAFC;
      border: 1px solid rgba(148, 163, 184, 0.28);
      backdrop-filter: blur(14px);
      -webkit-backdrop-filter: blur(14px);
      box-shadow:
        0 18px 40px -12px rgba(15, 23, 42, 0.52),
        0 0 0 1px rgba(255, 255, 255, 0.06) inset;
      pointer-events: none;
      animation: glEnter 0.22s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .gl-spinner {
      position: relative;
      width: 22px;
      height: 22px;
      border-radius: 50%;
      border: 2.5px solid rgba(165, 180, 252, 0.24);
      border-top-color: #818CF8;
      border-right-color: #F87171;
      animation: glSpin 0.78s linear infinite;
      flex-shrink: 0;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .gl-dot {
      width: 5px;
      height: 5px;
      border-radius: 50%;
      background: #E0E7FF;
      opacity: 0.9;
    }
    .gl-copy {
      display: flex;
      flex-direction: column;
      gap: 1px;
      line-height: 1.25;
      min-width: 0;
    }
    .gl-copy strong {
      font-size: 0.83rem;
      font-weight: 700;
      letter-spacing: 0.01em;
      color: #FFFFFF;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gl-copy small {
      font-size: 0.72rem;
      color: #CBD5E1;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .gl-badge {
      margin-left: auto;
      min-width: 20px;
      height: 20px;
      padding: 0 6px;
      border-radius: 999px;
      background: rgba(129, 140, 248, 0.28);
      color: #E0E7FF;
      font-size: 0.69rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }
    @media (max-width: 640px) {
      .gl-chip {
        left: 50%;
        right: auto;
        bottom: 16px;
        transform: translateX(-50%);
        animation: glEnterMobile 0.22s cubic-bezier(0.22, 1, 0.36, 1);
      }
    }
    @keyframes glSlide {
      0% { left: -40%; }
      100% { left: 105%; }
    }
    @keyframes glSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes glEnter {
      from { opacity: 0; transform: translateY(10px) scale(0.96); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    @keyframes glEnterMobile {
      from { opacity: 0; transform: translate(-50%, 10px) scale(0.96); }
      to { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
  `]
})
export class GlobalLoaderComponent {
  loading = inject(LoadingService);
}
