import { Injectable, OnDestroy, inject, signal } from '@angular/core';
import { ApiService, CustomerNotification } from './api.service';
import { APP_CONSTANTS } from './constant';

@Injectable({ providedIn: 'root' })
export class NotificationService implements OnDestroy {
  private api = inject(ApiService);

  phone = signal<string>(this.loadPhone());
  drawerOpen = signal(false);
  unreadCount = signal(0);
  items = signal<CustomerNotification[]>([]);
  permission = signal<NotificationPermission>(
    typeof Notification !== 'undefined' ? Notification.permission : 'default'
  );

  private knownIds = new Set<number>();
  private initialized = false;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    if (this.phone()) {
      this.refresh(false);
      this.startPolling();
    }
  }

  ngOnDestroy() {
    if (this.timer) clearInterval(this.timer);
  }

  setCustomerPhone(phone: string) {
    const clean = (phone || '').trim();
    if (!APP_CONSTANTS.REGEX.MOBILE_10.test(clean)) return;
    this.phone.set(clean);
    try { localStorage.setItem(APP_CONSTANTS.STORAGE_KEYS.CUSTOMER_PHONE, clean); } catch {}
    this.initialized = false;
    this.knownIds.clear();
    this.refresh(false);
    this.startPolling();
  }

  clearPhone() {
    this.phone.set('');
    this.items.set([]);
    this.unreadCount.set(0);
    this.knownIds.clear();
    try { localStorage.removeItem(APP_CONSTANTS.STORAGE_KEYS.CUSTOMER_PHONE); } catch {}
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  async enableBrowserNotifications() {
    if (typeof Notification === 'undefined') return;
    const perm = await Notification.requestPermission();
    this.permission.set(perm);
  }

  refresh(notifyNew = true) {
    const p = this.phone();
    if (!p) return;
    this.api.notifications(p).subscribe({
      next: res => {
        const list = res.notifications || [];
        if (notifyNew && this.initialized) {
          for (const n of list) {
            if (!this.knownIds.has(n.id) && !n.read) {
              this.showNativeNotification(n);
            }
          }
        }
        list.forEach(n => this.knownIds.add(n.id));
        this.initialized = true;
        this.items.set(list);
        this.unreadCount.set(res.unreadCount || 0);
      },
      error: () => {}
    });
  }

  markRead(id: number) {
    const p = this.phone();
    if (!p) return;
    this.api.markNotificationRead(id, p).subscribe(() => this.refresh(false));
  }

  markAllRead() {
    const p = this.phone();
    if (!p) return;
    this.api.markAllNotificationsRead(p).subscribe(() => this.refresh(false));
  }

  private startPolling() {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => this.refresh(true), APP_CONSTANTS.TIMING.NOTIFICATION_POLL_MS);
  }

  private showNativeNotification(n: CustomerNotification) {
    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification(n.title, { body: n.message });
      } catch {}
    }
  }

  private loadPhone(): string {
    try { return localStorage.getItem(APP_CONSTANTS.STORAGE_KEYS.CUSTOMER_PHONE) || ''; } catch { return ''; }
  }
}
