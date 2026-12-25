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
      <div class="gl-pill" role="status" aria-live="polite">
        <span class="gl-ring" aria-hidden="true"></span>
        <span class="gl-msg">{{ loading.currentMessage() }}</span>
        <span class="gl-sep" aria-hidden="true">·</span>
        <span class="gl-sub">{{ loading.currentSubMessage() }}</span>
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
      width: 36%;
      background: linear-gradient(90deg, transparent 0%, #4E47B5 35%, #6366F1 68%, #E53935 100%);
      border-radius: 999px;
      box-shadow: 0 0 10px rgba(78, 71, 181, 0.55);
      animation: glSlide 1.15s cubic-bezier(0.4, 0, 0.2, 1) infinite;
    }
    .gl-pill {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      z-index: 9999;
      display: inline-flex;
      align-items: center;
      gap: 9px;
      padding: 8px 16px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.94);
      color: #0F172A;
      border: 1px solid rgba(15, 23, 42, 0.1);
      backdrop-filter: blur(12px);
      -webkit-backdrop-filter: blur(12px);
      box-shadow: 0 10px 28px -8px rgba(15, 23, 42, 0.22);
      pointer-events: none;
      white-space: nowrap;
      max-width: calc(100vw - 28px);
      overflow: hidden;
      animation: glRise 0.2s cubic-bezier(0.22, 1, 0.36, 1);
    }
    .gl-ring {
      width: 15px;
      height: 15px;
      border-radius: 50%;
      border: 2px solid rgba(78, 71, 181, 0.2);
      border-top-color: #4E47B5;
      animation: glSpin 0.72s linear infinite;
      flex-shrink: 0;
    }
    .gl-msg {
      font-size: 0.8rem;
      font-weight: 700;
      color: #0F172A;
    }
    .gl-sep {
      color: #94A3B8;
      font-size: 0.82rem;
    }
    .gl-sub {
      font-size: 0.77rem;
      color: #64748B;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    @keyframes glSlide {
      0% { left: -40%; }
      100% { left: 105%; }
    }
    @keyframes glSpin {
      to { transform: rotate(360deg); }
    }
    @keyframes glRise {
      from { opacity: 0; transform: translate(-50%, 8px) scale(0.97); }
      to { opacity: 1; transform: translate(-50%, 0) scale(1); }
    }
  `]
})
export class GlobalLoaderComponent {
  loading = inject(LoadingService);
}
