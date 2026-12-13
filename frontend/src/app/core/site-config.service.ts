import { Injectable, inject, signal } from '@angular/core';
import { retry } from 'rxjs';
import { ApiService, CollectionSlot, LookupOption, NavLink, PromoOffer, ServiceableCity } from './api.service';
import { CurrencyService } from './currency.service';
import { CartService } from './cart.service';
import { APP_CONSTANTS } from './constant';

@Injectable({ providedIn: 'root' })
export class SiteConfigService {
  private api = inject(ApiService);
  private currency = inject(CurrencyService);
  private cart = inject(CartService);

  loaded = signal(false);
  settings = signal<Record<string, string>>({});
  headerLinks = signal<NavLink[]>([]);
  footerQuickLinks = signal<NavLink[]>([]);
  footerNetworkLinks = signal<NavLink[]>([]);
  cities = signal<ServiceableCity[]>([]);
  slots = signal<CollectionSlot[]>([]);
  offers = signal<PromoOffer[]>([]);
  lookups = signal<Record<string, LookupOption[]>>({});

  constructor() {
    this.refresh();
  }

  refresh() {
    this.api.siteBootstrap().pipe(
      retry({ count: APP_CONSTANTS.TIMING.API_RETRY_COUNT, delay: APP_CONSTANTS.TIMING.API_RETRY_DELAY_MS })
    ).subscribe({
      next: data => {
        this.settings.set(data.settings || {});
        this.headerLinks.set(data.headerLinks || []);
        this.footerQuickLinks.set(data.footerQuickLinks || []);
        this.footerNetworkLinks.set(data.footerNetworkLinks || []);
        this.cities.set(data.cities || []);
        this.slots.set(data.slots || []);
        this.offers.set(data.offers || []);
        this.lookups.set(data.lookups || {});

        const rate = Number(data.settings?.['usdRate']);
        if (rate > 0) this.currency.setRate(rate);

        if (!this.cart.hasCustomLocation() && data.settings?.['defaultCity'] && data.settings?.['defaultPincode']) {
          this.cart.setLocation(data.settings['defaultPincode'], data.settings['defaultCity'], false);
        }
        this.loaded.set(true);
      },
      error: () => this.loaded.set(true)
    });
  }

  setting(key: string): string {
    return this.settings()[key] ?? '';
  }

  settingList(key: string): string[] {
    const raw = this.settings()[key];
    return raw ? raw.split('|').map(s => s.trim()).filter(Boolean) : [];
  }

  lookupList(group: string): LookupOption[] {
    return this.lookups()[group] || [];
  }

  defaultLookupCode(group: string): string {
    const list = this.lookupList(group);
    const def = list.find(o => o.extraValue === 'DEFAULT') || list[0];
    return def ? def.optionCode : '';
  }

  parseQuery(query?: string | null): Record<string, string> | undefined {
    if (!query) return undefined;
    const out: Record<string, string> = {};
    for (const pair of query.split('&')) {
      const [k, v] = pair.split('=');
      if (k && v !== undefined) out[k] = v;
    }
    return Object.keys(out).length > 0 ? out : undefined;
  }
}
