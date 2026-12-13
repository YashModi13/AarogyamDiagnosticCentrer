import { Injectable, signal } from '@angular/core';

@Injectable({ providedIn: 'root' })
export class CurrencyService {
  currency = signal<'INR' | 'USD'>('INR');
  private usdRate = signal(84);

  set(c: 'INR' | 'USD') {
    this.currency.set(c);
  }

  setRate(rate: number) {
    if (rate > 0) this.usdRate.set(rate);
  }

  format(inrAmount: number | string | null | undefined): string {
    const num = Number(inrAmount || 0);
    if (this.currency() === 'USD') {
      const usd = Math.max(1, Math.round(num / this.usdRate()));
      return `$${usd.toLocaleString('en-US')}`;
    }
    return `₹${Math.round(num).toLocaleString('en-IN')}`;
  }
}
