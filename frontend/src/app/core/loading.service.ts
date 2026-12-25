import { Injectable, computed, signal } from '@angular/core';
import { APP_CONSTANTS } from './constant';

export interface LoaderEntry {
  id: number;
  message: string;
  subMessage: string;
}

@Injectable({ providedIn: 'root' })
export class LoadingService {
  private nextId = 1;
  private entries = signal<LoaderEntry[]>([]);
  private visible = signal(false);
  private showTimer: ReturnType<typeof setTimeout> | null = null;

  /** Immediate indicator for the slim top progress bar */
  hasActive = computed(() => this.entries().length > 0);
  /** Slightly delayed indicator for the floating status chip (avoids micro-flicker) */
  isLoading = computed(() => this.visible());
  activeCount = computed(() => this.entries().length);
  currentMessage = computed(() => {
    const list = this.entries();
    return list.length > 0 ? list[list.length - 1].message : APP_CONSTANTS.LOADER.MESSAGE;
  });
  currentSubMessage = computed(() => {
    const list = this.entries();
    return list.length > 0 ? list[list.length - 1].subMessage : APP_CONSTANTS.LOADER.SUB_MESSAGE;
  });

  show(message: string = APP_CONSTANTS.LOADER.MESSAGE, subMessage: string = APP_CONSTANTS.LOADER.SUB_MESSAGE): number {
    const id = this.nextId++;
    this.entries.update(list => [...list, { id, message, subMessage }]);
    if (!this.visible() && !this.showTimer) {
      this.showTimer = setTimeout(() => {
        this.showTimer = null;
        if (this.entries().length > 0) {
          this.visible.set(true);
        }
      }, APP_CONSTANTS.LOADER.SHOW_DELAY_MS);
    }
    return id;
  }

  hide(id?: number) {
    this.entries.update(list => {
      if (id === undefined) return list.length > 0 ? list.slice(0, -1) : list;
      return list.filter(e => e.id !== id);
    });
    if (this.entries().length === 0) {
      if (this.showTimer) {
        clearTimeout(this.showTimer);
        this.showTimer = null;
      }
      this.visible.set(false);
    }
  }
}
