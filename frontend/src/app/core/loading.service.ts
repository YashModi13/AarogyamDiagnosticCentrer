import { Injectable, computed, signal } from '@angular/core';
import { APP_CONSTANTS } from './constant';

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private activeRequests = signal(0);
  private visible = signal(false);
  private showTimer: ReturnType<typeof setTimeout> | null = null;

  /** Immediate indicator for the slim top progress bar */
  hasActive = computed(() => this.activeRequests() > 0);
  /** Slightly delayed indicator for the floating loading card (avoids micro-flicker) */
  isLoading = computed(() => this.visible());
  activeCount = computed(() => this.activeRequests());

  show() {
    this.activeRequests.update(n => n + 1);
    if (!this.visible() && !this.showTimer) {
      this.showTimer = setTimeout(() => {
        this.showTimer = null;
        if (this.activeRequests() > 0) {
          this.visible.set(true);
        }
      }, APP_CONSTANTS.LOADER.SHOW_DELAY_MS);
    }
  }

  hide() {
    this.activeRequests.update(n => Math.max(0, n - 1));
    if (this.activeRequests() === 0) {
      if (this.showTimer) {
        clearTimeout(this.showTimer);
        this.showTimer = null;
      }
      this.visible.set(false);
    }
  }
}
