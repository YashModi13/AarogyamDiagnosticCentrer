import { Injectable, computed, signal } from '@angular/core';
import { HealthPackage, LabTest } from './api.service';
import { APP_CONSTANTS } from './constant';

export interface CartItem {
  type: 'TEST' | 'PACKAGE';
  id: number;
  name: string;
  price: number;
  mrp: number;
  parametersCount?: number;
  fastingRequired: boolean;
  reportTime: string;
  quantity: number;
}

@Injectable({ providedIn: 'root' })
export class CartService {
  items = signal<CartItem[]>(this.loadCart());
  drawerOpen = signal(false);
  locationModalOpen = signal(false);

  location = signal<{ pincode: string; city: string }>(this.loadLocation());
  compareIds = signal<number[]>([]);
  selectedPromoCode = signal<string>(this.loadPromo());

  count = computed(() => this.items().reduce((acc, i) => acc + i.quantity, 0));
  totalPrice = computed(() => this.items().reduce((acc, i) => acc + i.price * i.quantity, 0));
  totalMrp = computed(() => this.items().reduce((acc, i) => acc + (i.mrp || i.price) * i.quantity, 0));
  totalSavings = computed(() => Math.max(0, this.totalMrp() - this.totalPrice()));
  anyFastingRequired = computed(() => this.items().some(i => i.fastingRequired));

  addPackage(pkg: HealthPackage, openDrawer = true) {
    this.upsert({
      type: 'PACKAGE',
      id: pkg.id,
      name: pkg.name,
      price: Number(pkg.price),
      mrp: Number(pkg.mrp || pkg.price),
      parametersCount: pkg.parametersCount,
      fastingRequired: pkg.fastingRequired,
      reportTime: pkg.reportTime,
      quantity: 1
    }, openDrawer);
  }

  addTest(test: LabTest, openDrawer = true) {
    this.upsert({
      type: 'TEST',
      id: test.id,
      name: test.name,
      price: Number(test.price),
      mrp: Number(test.price),
      fastingRequired: test.fastingRequired,
      reportTime: test.reportTime,
      quantity: 1
    }, openDrawer);
  }

  private upsert(item: CartItem, openDrawer: boolean) {
    const list = [...this.items()];
    const idx = list.findIndex(x => x.type === item.type && x.id === item.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], quantity: list[idx].quantity + 1 };
    } else {
      list.push(item);
    }
    this.items.set(list);
    this.saveCart(list);
    if (openDrawer) this.drawerOpen.set(true);
  }

  updateQty(type: 'TEST' | 'PACKAGE', id: number, delta: number) {
    const list = this.items()
      .map(i => (i.type === type && i.id === id ? { ...i, quantity: i.quantity + delta } : i))
      .filter(i => i.quantity > 0);
    this.items.set(list);
    this.saveCart(list);
  }

  remove(type: 'TEST' | 'PACKAGE', id: number) {
    const list = this.items().filter(i => !(i.type === type && i.id === id));
    this.items.set(list);
    this.saveCart(list);
  }

  clear() {
    this.items.set([]);
    this.saveCart([]);
  }

  isInCart(type: 'TEST' | 'PACKAGE', id: number): boolean {
    return this.items().some(i => i.type === type && i.id === id);
  }

  hasCustomLocation(): boolean {
    try { return !!localStorage.getItem(APP_CONSTANTS.STORAGE_KEYS.LOCATION); } catch { return false; }
  }

  setLocation(pincode: string, city: string, persist = true) {
    const val = { pincode, city };
    this.location.set(val);
    if (persist) {
      try { localStorage.setItem(APP_CONSTANTS.STORAGE_KEYS.LOCATION, JSON.stringify(val)); } catch {}
    }
  }

  setPromoCode(code: string) {
    this.selectedPromoCode.set(code);
    try {
      if (code) localStorage.setItem(APP_CONSTANTS.STORAGE_KEYS.PROMO, code);
      else localStorage.removeItem(APP_CONSTANTS.STORAGE_KEYS.PROMO);
    } catch {}
  }

  toggleCompare(id: number): boolean {
    const curr = this.compareIds();
    if (curr.includes(id)) {
      this.compareIds.set(curr.filter(x => x !== id));
      return true;
    }
    if (curr.length >= APP_CONSTANTS.LIMITS.MAX_COMPARE_PACKAGES) return false;
    this.compareIds.set([...curr, id]);
    return true;
  }

  clearCompare() {
    this.compareIds.set([]);
  }

  private loadCart(): CartItem[] {
    try {
      const raw = localStorage.getItem(APP_CONSTANTS.STORAGE_KEYS.CART);
      return raw ? JSON.parse(raw) : [];
    } catch { return []; }
  }

  private saveCart(items: CartItem[]) {
    try { localStorage.setItem(APP_CONSTANTS.STORAGE_KEYS.CART, JSON.stringify(items)); } catch {}
  }

  private loadLocation(): { pincode: string; city: string } {
    try {
      const raw = localStorage.getItem(APP_CONSTANTS.STORAGE_KEYS.LOCATION);
      return raw ? JSON.parse(raw) : { pincode: '', city: '' };
    } catch { return { pincode: '', city: '' }; }
  }

  private loadPromo(): string {
    try { return localStorage.getItem(APP_CONSTANTS.STORAGE_KEYS.PROMO) || ''; } catch { return ''; }
  }
}
