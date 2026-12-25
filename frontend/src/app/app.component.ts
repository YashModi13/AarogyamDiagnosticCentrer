import { Component, inject, signal, HostListener } from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { filter } from 'rxjs';
import { ApiService, HealthPackage, LabTest } from './core/api.service';
import { CartService } from './core/cart.service';
import { CurrencyService } from './core/currency.service';
import { SiteConfigService } from './core/site-config.service';
import { NotificationService } from './core/notification.service';
import { APP_CONSTANTS } from './core/constant';
import { GlobalLoaderComponent } from './core/global-loader.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, FormsModule, GlobalLoaderComponent],
  template: `
    <app-global-loader />
    @if (isStaffRoute()) {
      <router-outlet />
    } @else {
    <!-- Two-Tier Sticky Header (100% DB-Driven via cms.site_setting & cms.nav_link) -->
    <header class="site-header">
      <div class="container top-bar">
        <a routerLink="/" class="brand">
          <div class="brand-box">
            <span class="brand-title">{{ site.setting('brandName') }}</span>
            <span class="brand-tag">{{ site.setting('brandSub') }}</span>
          </div>
          <div class="brand-sub">
            <span class="nabl-dot"></span>
            <span>{{ site.setting('brandTagline') }}</span>
          </div>
        </a>

        <button type="button" class="location-btn" (click)="openLocationModal()" title="Check serviceability by Pincode">
          <span class="loc-pin">📍</span>
          <span class="loc-meta">
            <small>COLLECTION AT</small>
            <strong>{{ cart.location().city }} ({{ cart.location().pincode }}) ▾</strong>
          </span>
        </button>

        <div class="search-wrap" (click)="$event.stopPropagation()">
          <input
            type="search"
            [(ngModel)]="searchText"
            (input)="onSearchInput()"
            (focus)="searchFocused.set(true)"
            (keydown.enter)="submitSearch()"
            placeholder="Search tests, Aarogyam packages, thyroid, vitamins..."
            aria-label="Search tests and packages"
          />
          <button type="button" class="search-btn" (click)="submitSearch()">Search</button>

          @if (searchFocused() && searchText.trim().length >= minSearchChars) {
            <div class="search-dropdown">
              @if (searching()) {
                <div class="sd-empty">Searching catalog...</div>
              } @else if (searchResults().packages.length === 0 && searchResults().tests.length === 0) {
                <div class="sd-empty">No matching tests or packages found for "{{ searchText }}".</div>
              } @else {
                @if (searchResults().packages.length > 0) {
                  <div class="sd-group">Health Packages</div>
                  @for (p of searchResults().packages.slice(0, 4); track p.id) {
                    <div class="sd-item">
                      <div class="sd-info" (click)="goTo('/packages')">
                        <strong>{{ p.name }}</strong>
                        <small>{{ p.parametersCount }} Parameters · {{ p.fastingRequired ? 'Fasting Req.' : 'No Fasting' }}</small>
                      </div>
                      <div class="sd-actions">
                        <span class="sd-price tabular">{{ curr.format(p.price) }}</span>
                        <button type="button" class="btn btn-indigo-mid btn-sm" (click)="addPackageFromSearch(p)">+ Add</button>
                      </div>
                    </div>
                  }
                }
                @if (searchResults().tests.length > 0) {
                  <div class="sd-group">Individual Lab Tests</div>
                  @for (t of searchResults().tests.slice(0, 5); track t.id) {
                    <div class="sd-item">
                      <div class="sd-info" (click)="goTo('/tests')">
                        <strong>{{ t.name }}</strong>
                        <small>{{ t.category }} · Report: {{ t.reportTime }}</small>
                      </div>
                      <div class="sd-actions">
                        <span class="sd-price tabular">{{ curr.format(t.price) }}</span>
                        <button type="button" class="btn btn-indigo-mid btn-sm" (click)="addTestFromSearch(t)">+ Add</button>
                      </div>
                    </div>
                  }
                }
              }
            </div>
          }
        </div>

        <div class="header-actions">
          @if (site.setting('phoneDisplay')) {
            <a [href]="'tel:' + site.setting('phoneHref')" class="phone-pill">
              <span>📞</span>
              <span>{{ site.setting('phoneDisplay') }}</span>
            </a>
          }

          <button type="button" class="notif-pill" (click)="notif.drawerOpen.set(true)" title="Booking Status Notifications">
            <span>🔔</span>
            @if (notif.unreadCount() > 0) {
              <span class="cart-badge">{{ notif.unreadCount() }}</span>
            }
          </button>

          <button type="button" class="cart-pill" (click)="cart.drawerOpen.set(true)">
            <span>🛒</span>
            <span>Cart</span>
            @if (cart.count() > 0) {
              <span class="cart-badge">{{ cart.count() }}</span>
            }
          </button>

          <button type="button" class="menu-toggle" (click)="mobileMenu.set(!mobileMenu())" aria-label="Toggle Menu">
            ☰
          </button>
        </div>
      </div>

      <div class="nav-row" [class.open]="mobileMenu()">
        <div class="container nav-inner">
          <nav class="main-nav" (click)="mobileMenu.set(false)">
            @for (link of site.headerLinks(); track link.id) {
              <a
                [routerLink]="link.routePath"
                [queryParams]="site.parseQuery(link.queryParams)"
                routerLinkActive="active"
                [routerLinkActiveOptions]="{ exact: link.routePath === '/' }"
              >
                {{ link.label }}
              </a>
            }
          </nav>

          <div class="currency-toggle" role="group" aria-label="Currency toggle">
            <button type="button" [class.active]="curr.currency() === 'INR'" (click)="curr.set('INR')">₹ INR</button>
            <button type="button" [class.active]="curr.currency() === 'USD'" (click)="curr.set('USD')">$ USD</button>
          </div>
        </div>
      </div>
    </header>

    <main><router-outlet /></main>

    <!-- Rich 4-Column Footer (100% DB-Driven) -->
    <footer class="site-footer">
      <div class="container footer-grid">
        <div class="footer-col">
          <div class="brand-box footer-logo">
            <span class="brand-title">{{ site.setting('brandName') }}</span>
            <span class="brand-tag">{{ site.setting('brandSub') }}</span>
          </div>
          <p class="footer-desc">{{ site.setting('footerDescription') }}</p>
          <div class="footer-contact-list">
            @if (site.setting('contactPerson')) {
              <span><span>👤</span> Contact: <strong>{{ site.setting('contactPerson') }}</strong></span>
            }
            <a [href]="'tel:' + site.setting('phoneHref')"><span>📞</span> {{ site.setting('phoneDisplay') }}</a>
            <a [href]="'mailto:' + site.setting('email')"><span>✉️</span> {{ site.setting('email') }}</a>
            <span><span>🕖</span> Home Collection: {{ site.setting('homeTimings') }}</span>
          </div>
        </div>

        <div class="footer-col">
          <h4>Quick Links</h4>
          <ul>
            @for (link of site.footerQuickLinks(); track link.id) {
              <li><a [routerLink]="link.routePath" [queryParams]="site.parseQuery(link.queryParams)">{{ link.label }}</a></li>
            }
          </ul>
        </div>

        <div class="footer-col">
          <h4>Popular Profiles &amp; Network</h4>
          <ul>
            @for (link of site.footerNetworkLinks(); track link.id) {
              <li><a [routerLink]="link.routePath" [queryParams]="site.parseQuery(link.queryParams)">{{ link.label }}</a></li>
            }
          </ul>
        </div>

        <div class="footer-col">
          <h4>Central Reference Lab</h4>
          <div class="lab-address-card">
            <strong>{{ site.setting('centralLabName') }}</strong>
            <p>{{ site.setting('centralLabAddress') }}</p>
            <div class="accred-pills">
              @for (pill of site.settingList('accreditationPills'); track pill) {
                <span>{{ pill }}</span>
              }
            </div>
          </div>
        </div>
      </div>

      <div class="footer-bottom">
        <div class="container footer-bottom-inner">
          <span>&copy; {{ year }} {{ site.setting('copyrightText') }}</span>
          <div class="footer-badges">
            <span>100% NABL Accredited Labs</span>
            <span>•</span>
            <span>Free Home Collection</span>
          </div>
        </div>
      </div>
    </footer>

    <!-- Floating WhatsApp Widget -->
    @if (site.setting('whatsappNumber')) {
      <a
        class="whatsapp-float"
        [href]="'https://wa.me/' + site.setting('whatsappNumber') + '?text=Hi%20Aarogyam%20Diagnostic%20Centre%2C%20I%20would%20like%20to%20book%20a%20test.'"
        target="_blank"
        rel="noopener"
        title="Chat on WhatsApp"
        aria-label="Chat on WhatsApp"
      >
        <svg viewBox="0 0 32 32" width="28" height="28" fill="#fff" aria-hidden="true">
          <path d="M16 .5C7.44.5.5 7.44.5 16c0 2.74.72 5.41 2.08 7.77L.38 31.6l8.04-2.11A15.42 15.42 0 0 0 16 31.5c8.56 0 15.5-6.94 15.5-15.5S24.56.5 16 .5zm0 28.35c-2.42 0-4.79-.65-6.86-1.88l-.49-.29-4.77 1.25 1.27-4.65-.32-.51A12.82 12.82 0 0 1 3.15 16C3.15 8.91 8.91 3.15 16 3.15S28.85 8.91 28.85 16 23.09 28.85 16 28.85zm7.04-9.62c-.39-.2-2.28-1.13-2.64-1.26-.35-.13-.61-.2-.87.2s-1 1.26-1.22 1.52-.45.29-.84.1a10.56 10.56 0 0 1-3.11-1.92 11.67 11.67 0 0 1-2.15-2.68c-.23-.39-.02-.6.17-.79.18-.18.39-.45.58-.68.2-.23.26-.39.39-.65.13-.26.06-.49-.03-.68s-.87-2.1-1.19-2.88c-.31-.76-.63-.65-.87-.66h-.74c-.26 0-.68.1-1.03.49s-1.36 1.32-1.36 3.23 1.39 3.75 1.58 4.01c.2.26 2.74 4.18 6.64 5.86.93.4 1.65.64 2.21.82.93.3 1.78.26 2.45.16.75-.11 2.28-.93 2.6-1.84.32-.9.32-1.68.23-1.84-.1-.16-.35-.26-.74-.45z"/>
        </svg>
      </a>
    }

    <!-- Slide-over Customer Notification Drawer -->
    @if (notif.drawerOpen()) {
      <div class="drawer-backdrop" (click)="notif.drawerOpen.set(false)">
        <aside class="cart-drawer" (click)="$event.stopPropagation()">
          <div class="drawer-head">
            <div>
              <h3>Booking &amp; Report Alerts</h3>
              <small>{{ notif.phone() ? ('Mobile: +91 ' + notif.phone()) : 'Link your mobile number for live alerts' }}</small>
            </div>
            <button type="button" class="close-x" (click)="notif.drawerOpen.set(false)">✕</button>
          </div>

          <div class="drawer-body">
            <div class="notif-phone-box">
              <div style="display:flex;gap:6px">
                <input [(ngModel)]="notifPhoneInput" maxlength="10" placeholder="Enter 10-digit Mobile Number" />
                <button type="button" class="btn btn-indigo btn-sm" (click)="linkNotifPhone()">Link</button>
              </div>
              <div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;gap:8px;flex-wrap:wrap">
                @if (notif.permission() === 'granted') {
                  <span class="badge badge-teal">✅ Mobile Browser Push Enabled</span>
                } @else {
                  <button type="button" class="btn btn-outline-indigo btn-sm" (click)="notif.enableBrowserNotifications()">
                    🔔 Enable Mobile Push Alerts
                  </button>
                }
                @if (notif.unreadCount() > 0) {
                  <button type="button" class="btn btn-outline-indigo btn-sm" (click)="notif.markAllRead()">Mark all read</button>
                }
              </div>
            </div>

            @if (!notif.phone()) {
              <div class="drawer-empty">
                <div style="font-size:2.2rem">📲</div>
                <h4>Stay Updated on Your Mobile</h4>
                <p class="muted">Enter your mobile number (or place a booking) to receive free live alerts when your sample is collected and report is ready.</p>
              </div>
            } @else if (notif.items().length === 0) {
              <div class="drawer-empty">
                <div style="font-size:2.2rem">🔔</div>
                <h4>No notifications yet</h4>
                <p class="muted">Booking confirmations and sample status updates for <b>{{ notif.phone() }}</b> will appear here automatically.</p>
              </div>
            } @else {
              <div class="cart-items" style="margin-top:12px">
                @for (n of notif.items(); track n.id) {
                  <div class="notif-item" [class.unread]="!n.read" (click)="notif.markRead(n.id)">
                    <div style="display:flex;justify-content:space-between;gap:8px;align-items:center">
                      <strong>{{ n.title }}</strong>
                      @if (!n.read) { <span class="badge badge-coral">NEW</span> }
                    </div>
                    <p style="margin:4px 0;font-size:.84rem;color:#334155">{{ n.message }}</p>
                    <div style="display:flex;justify-content:space-between;align-items:center">
                      <small class="muted">{{ n.createdAt.replace('T', ' ').slice(0, 16) }}</small>
                      <a routerLink="/reports" [queryParams]="{ bookingId: n.bookingId }" style="font-size:.78rem;font-weight:700;color:var(--indigo)" (click)="notif.drawerOpen.set(false)">
                        Track #{{ n.bookingId }} →
                      </a>
                    </div>
                  </div>
                }
              </div>
            }
          </div>
        </aside>
      </div>
    }

    <!-- Slide-over Cart Drawer -->
    @if (cart.drawerOpen()) {
      <div class="drawer-backdrop" (click)="cart.drawerOpen.set(false)">
        <aside class="cart-drawer" (click)="$event.stopPropagation()">
          <div class="drawer-head">
            <div>
              <h3>Your Diagnostic Cart</h3>
              <small>{{ cart.count() }} item(s) selected</small>
            </div>
            <button type="button" class="close-x" (click)="cart.drawerOpen.set(false)">✕</button>
          </div>

          <div class="drawer-body">
            @if (cart.items().length === 0) {
              <div class="drawer-empty">
                <div style="font-size:2.4rem">🧪</div>
                <h4>Your cart is empty</h4>
                <p class="muted">Add Aarogyam health packages or individual blood tests to book free home sample collection.</p>
                <a routerLink="/packages" class="btn btn-indigo" (click)="cart.drawerOpen.set(false)">Explore Health Packages</a>
              </div>
            } @else {
              @if (cart.anyFastingRequired()) {
                <div class="fasting-alert">
                  <span>🍽️</span>
                  <span><strong>Fasting Note:</strong> One or more selected items require 10–12 hours of overnight fasting (plain water allowed).</span>
                </div>
              }

              <div class="cart-items">
                @for (item of cart.items(); track item.type + '-' + item.id) {
                  <div class="cart-row">
                    <div class="cart-row-info">
                      <span class="badge" [class.badge-indigo]="item.type === 'PACKAGE'" [class.badge-teal]="item.type === 'TEST'">
                        {{ item.type === 'PACKAGE' ? (item.parametersCount + ' Parameters') : 'Lab Test' }}
                      </span>
                      <strong>{{ item.name }}</strong>
                      <small class="muted">
                        Report: {{ item.reportTime }} · {{ item.fastingRequired ? 'Fasting Req.*' : 'No Fasting' }}
                      </small>
                      <div class="cart-price-line">
                        <span class="tabular"><b>{{ curr.format(item.price * item.quantity) }}</b></span>
                        @if (item.mrp > item.price) {
                          <span class="mrp">{{ curr.format(item.mrp * item.quantity) }}</span>
                        }
                      </div>
                    </div>

                    <div class="cart-qty">
                      <button type="button" (click)="cart.updateQty(item.type, item.id, -1)">−</button>
                      <span>{{ item.quantity }}</span>
                      <button type="button" (click)="cart.updateQty(item.type, item.id, 1)">+</button>
                      <button type="button" class="trash-btn" (click)="cart.remove(item.type, item.id)" title="Remove">🗑</button>
                    </div>
                  </div>
                }
              </div>

              @if (site.offers().length > 0) {
                <div class="drawer-offers">
                  <small><b>Available Offers:</b></small>
                  <div class="offer-pills">
                    @for (o of site.offers(); track o.id) {
                      <button
                        type="button"
                        class="offer-chip"
                        [class.selected]="cart.selectedPromoCode() === o.code"
                        (click)="cart.setPromoCode(o.code)"
                      >
                        {{ o.code }} ({{ o.badgeText }})
                      </button>
                    }
                  </div>
                </div>
              }
            }
          </div>

          @if (cart.items().length > 0) {
            <div class="drawer-foot">
              <div class="summary-line">
                <span>Home Sample Collection</span>
                <span class="free-tag">FREE</span>
              </div>
              @if (cart.totalSavings() > 0) {
                <div class="summary-line savings">
                  <span>Total Package Discount</span>
                  <span>− {{ curr.format(cart.totalSavings()) }}</span>
                </div>
              }
              <div class="summary-line total">
                <span>Subtotal (Apply Promo at Checkout)</span>
                <span class="tabular">{{ curr.format(cart.totalPrice()) }}</span>
              </div>
              <div class="drawer-cta-row">
                <button type="button" class="btn btn-outline-indigo btn-sm" (click)="cart.clear()">Clear</button>
                <a routerLink="/book" [queryParams]="{ mode: 'cart' }" class="btn btn-coral" style="flex:1" (click)="cart.drawerOpen.set(false)">
                  Proceed to Book Slot →
                </a>
              </div>
            </div>
          }
        </aside>
      </div>
    }

    <!-- Pincode Serviceability Modal (Cities loaded from cms.serviceable_city) -->
    @if (cart.locationModalOpen()) {
      <div class="modal-backdrop" (click)="cart.locationModalOpen.set(false)">
        <div class="modal-box" style="max-width:480px" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
            <h3 style="margin:0;color:var(--indigo)">Check Home Collection Availability</h3>
            <button type="button" class="close-x" (click)="cart.locationModalOpen.set(false)">✕</button>
          </div>
          <p class="muted" style="margin-top:0">Enter your 6-digit pincode to verify free home sample collection and earliest slot.</p>
          <div style="display:flex;gap:8px">
            <input [(ngModel)]="pincodeInput" maxlength="6" placeholder="Enter 6-digit Pincode" (keydown.enter)="verifyPincode()" />
            <button type="button" class="btn btn-indigo" (click)="verifyPincode()" [disabled]="checkingPin()">
              {{ checkingPin() ? 'Checking...' : 'Check' }}
            </button>
          </div>
          @if (pincodeResult()) {
            <div class="pin-result" [class.ok]="pincodeResult()!.serviceable" [class.bad]="!pincodeResult()!.serviceable">
              <strong>{{ pincodeResult()!.serviceable ? '✅ Serviceable' : '⚠️ Not Serviceable' }}</strong>
              <p>{{ pincodeResult()!.message }}</p>
              @if (pincodeResult()!.earliestSlot) {
                <small>Earliest slot: <b>{{ pincodeResult()!.earliestSlot }}</b></small>
              }
            </div>
          }
          @if (site.cities().length > 0) {
            <div class="quick-cities">
              <small class="muted">Serviceable Cities:</small>
              <div class="city-chips">
                @for (c of site.cities(); track c.id) {
                  <button type="button" (click)="selectQuickCity(c.pincode, c.cityName)">
                    {{ c.cityName }} ({{ c.pincode }})
                  </button>
                }
              </div>
            </div>
          }
        </div>
      </div>
    }
    }
  `,
  styles: [`
    .site-header {
      background: #fff;
      position: sticky;
      top: 0;
      z-index: 60;
      box-shadow: 0 2px 12px rgba(15, 29, 66, 0.07);
    }
    .top-bar {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 10px;
      padding-bottom: 10px;
    }
    .brand { display: flex; align-items: center; gap: 10px; flex-shrink: 0; }
    .brand-box {
      border: 2px solid var(--coral);
      border-radius: 8px;
      padding: 4px 10px;
      display: flex;
      flex-direction: column;
      line-height: 1.05;
      background: #fff;
    }
    .brand-title { font-family: 'Plus Jakarta Sans', sans-serif; font-weight: 800; font-size: 1.08rem; color: var(--indigo); letter-spacing: 0.03em; }
    .brand-tag { font-size: 0.56rem; font-weight: 700; color: var(--coral); letter-spacing: 0.08em; }
    .brand-sub { display: none; align-items: center; gap: 6px; font-size: 0.74rem; color: var(--muted); font-weight: 600; }
    .nabl-dot { width: 8px; height: 8px; border-radius: 50%; background: #10B981; display: inline-block; }

    .location-btn {
      display: flex;
      align-items: center;
      gap: 7px;
      background: #F8FAFC;
      border: 1px solid var(--border);
      border-radius: 10px;
      padding: 6px 11px;
      cursor: pointer;
      text-align: left;
      flex-shrink: 0;
    }
    .location-btn:hover { border-color: var(--indigo-mid); background: var(--lavender); }
    .loc-meta { display: flex; flex-direction: column; line-height: 1.15; }
    .loc-meta small { font-size: 0.62rem; color: var(--muted); font-weight: 700; letter-spacing: 0.04em; }
    .loc-meta strong { font-size: 0.8rem; color: var(--navy); }

    .search-wrap {
      flex: 1;
      max-width: 420px;
      display: flex;
      align-items: center;
      background: #F8FAFC;
      border: 1px solid #CBD5E1;
      border-radius: 999px;
      padding: 3px 4px 3px 14px;
      position: relative;
    }
    .search-wrap input {
      border: 0;
      background: transparent;
      padding: 6px 8px 6px 0;
      font-size: 0.88rem;
      box-shadow: none;
    }
    .search-wrap input:focus { box-shadow: none; }
    .search-btn {
      background: var(--indigo);
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 7px 16px;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      flex-shrink: 0;
    }
    .search-dropdown {
      position: absolute;
      top: calc(100% + 8px);
      left: 0;
      right: 0;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      box-shadow: var(--shadow-lg);
      max-height: 380px;
      overflow-y: auto;
      z-index: 80;
      padding: 8px;
    }
    .sd-group { font-size: 0.72rem; font-weight: 700; text-transform: uppercase; color: var(--muted); padding: 6px 10px 4px; letter-spacing: 0.05em; }
    .sd-item { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 8px; }
    .sd-item:hover { background: var(--bg); }
    .sd-info { display: flex; flex-direction: column; cursor: pointer; min-width: 0; }
    .sd-info strong { font-size: 0.88rem; color: var(--navy); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .sd-info small { font-size: 0.75rem; color: var(--muted); }
    .sd-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .sd-price { font-weight: 700; color: var(--indigo); font-size: 0.88rem; }
    .sd-empty { padding: 14px; text-align: center; color: var(--muted); font-size: 0.86rem; }

    .header-actions { display: flex; align-items: center; gap: 8px; flex-shrink: 0; }
    .phone-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      border: 1.5px solid var(--coral);
      color: var(--coral);
      border-radius: 999px;
      padding: 6px 12px;
      font-weight: 700;
      font-size: 0.82rem;
      background: #fff;
    }
    .phone-pill:hover { background: var(--blush); }
    .notif-pill {
      display: inline-flex;
      align-items: center;
      gap: 5px;
      background: #F8FAFC;
      border: 1px solid var(--border);
      border-radius: 999px;
      padding: 7px 11px;
      cursor: pointer;
      font-size: 0.9rem;
    }
    .notif-pill:hover { background: var(--lavender); }
    .cart-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: var(--indigo);
      color: #fff;
      border: 0;
      border-radius: 999px;
      padding: 7px 14px;
      font-weight: 600;
      font-size: 0.86rem;
      cursor: pointer;
    }
    .cart-badge {
      background: var(--coral);
      color: #fff;
      border-radius: 999px;
      min-width: 20px;
      height: 20px;
      padding: 0 5px;
      font-size: 0.74rem;
      font-weight: 700;
      display: inline-flex;
      align-items: center;
      justify-content: center;
    }
    .menu-toggle {
      display: none;
      background: #F1F5F9;
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 6px 10px;
      font-size: 1.15rem;
      cursor: pointer;
    }

    .nav-row { border-top: 1px solid #EEF2F7; background: #fff; }
    .nav-inner { display: flex; justify-content: space-between; align-items: center; gap: 16px; }
    .main-nav { display: flex; align-items: center; gap: 20px; overflow-x: auto; scrollbar-width: none; }
    .main-nav::-webkit-scrollbar { display: none; }
    .main-nav a {
      padding: 10px 2px;
      font-size: 0.88rem;
      font-weight: 600;
      color: #334155;
      border-bottom: 2.5px solid transparent;
      white-space: nowrap;
      transition: color 0.15s, border-color 0.15s;
    }
    .main-nav a:hover { color: var(--indigo); }
    .main-nav a.active { color: var(--indigo); border-bottom-color: var(--coral); }

    .currency-toggle { display: inline-flex; background: #F1F5F9; border-radius: 999px; padding: 3px; flex-shrink: 0; }
    .currency-toggle button { border: 0; background: transparent; padding: 4px 10px; border-radius: 999px; font-size: 0.75rem; font-weight: 700; color: var(--muted); cursor: pointer; }
    .currency-toggle button.active { background: var(--indigo); color: #fff; }

    main { min-height: 70vh; }

    .site-footer { background: #fff; border-top: 1px solid var(--border); margin-top: 56px; }
    .footer-grid { display: grid; grid-template-columns: 1.3fr 1fr 1fr 1.2fr; gap: 28px; padding-top: 44px; padding-bottom: 36px; }
    .footer-logo { width: fit-content; margin-bottom: 12px; }
    .footer-desc { color: var(--muted); font-size: 0.88rem; margin: 0 0 14px; }
    .footer-contact-list { display: flex; flex-direction: column; gap: 7px; font-size: 0.86rem; color: #334155; }
    .footer-contact-list a:hover { color: var(--indigo); }
    .footer-col h4 { margin: 0 0 14px; color: var(--indigo); font-size: 1rem; }
    .footer-col ul { list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px; }
    .footer-col li a { font-size: 0.88rem; color: #475569; }
    .footer-col li a:hover { color: var(--coral); }
    .lab-address-card { border: 1px solid var(--border); border-left: 4px solid var(--indigo); border-radius: 10px; padding: 14px; background: #F8FAFC; font-size: 0.84rem; }
    .lab-address-card p { margin: 6px 0 10px; color: var(--muted); }
    .accred-pills { display: flex; flex-wrap: wrap; gap: 6px; }
    .accred-pills span { background: var(--lavender); color: var(--indigo); font-size: 0.72rem; font-weight: 700; padding: 3px 8px; border-radius: 6px; }
    .footer-bottom { background: var(--navy); color: #CBD5E1; padding: 14px 0; font-size: 0.82rem; }
    .footer-bottom-inner { display: flex; justify-content: space-between; align-items: center; gap: 12px; flex-wrap: wrap; padding-right: 76px; }
    .footer-badges { display: flex; gap: 10px; color: #94A3B8; font-weight: 600; }

    .whatsapp-float {
      position: fixed;
      right: 22px;
      bottom: 22px;
      width: 56px;
      height: 56px;
      border-radius: 50%;
      background: #25D366;
      display: flex;
      align-items: center;
      justify-content: center;
      box-shadow: 0 8px 24px rgba(37, 211, 102, 0.42);
      z-index: 70;
      transition: transform 0.2s;
    }
    .whatsapp-float:hover { transform: scale(1.07); }

    .drawer-backdrop { position: fixed; inset: 0; background: rgba(15, 29, 66, 0.52); z-index: 95; display: flex; justify-content: flex-end; }
    .cart-drawer { width: 100%; max-width: 420px; background: #fff; height: 100%; display: flex; flex-direction: column; box-shadow: -8px 0 32px rgba(0,0,0,0.18); }
    .drawer-head { padding: 18px 20px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; background: var(--ice); }
    .drawer-head h3 { margin: 0; color: var(--indigo); font-size: 1.15rem; }
    .drawer-head small { color: var(--muted); }
    .close-x { border: 1px solid var(--border); background: #fff; border-radius: 8px; width: 32px; height: 32px; cursor: pointer; font-weight: 700; }
    .drawer-body { flex: 1; overflow-y: auto; padding: 18px 20px; }
    .drawer-empty { text-align: center; padding: 48px 16px; display: flex; flex-direction: column; align-items: center; gap: 10px; }
    .fasting-alert { display: flex; gap: 8px; background: #FEF3C7; border: 1px solid #FDE68A; color: #92400E; border-radius: 10px; padding: 10px 12px; font-size: 0.82rem; margin-bottom: 14px; }
    .cart-items { display: flex; flex-direction: column; gap: 12px; }
    .cart-row { border: 1px solid var(--border); border-radius: 12px; padding: 12px; display: flex; justify-content: space-between; gap: 10px; align-items: center; }
    .cart-row-info { display: flex; flex-direction: column; gap: 4px; min-width: 0; }
    .cart-row-info strong { font-size: 0.92rem; color: var(--navy); }
    .cart-price-line { font-size: 0.96rem; color: var(--indigo); }
    .cart-qty { display: flex; align-items: center; gap: 6px; flex-shrink: 0; }
    .cart-qty button { width: 28px; height: 28px; border: 1px solid var(--border); border-radius: 6px; background: #F8FAFC; cursor: pointer; font-weight: 700; }
    .cart-qty .trash-btn { border-color: transparent; background: transparent; color: var(--coral); }
    .notif-phone-box { background: var(--bg); border: 1px solid var(--border); border-radius: 12px; padding: 12px; }
    .notif-item { border: 1px solid var(--border); border-radius: 12px; padding: 12px; cursor: pointer; }
    .notif-item.unread { background: #F8FAFF; border-color: #A5B4FC; }
    .drawer-offers { margin-top: 16px; padding-top: 12px; border-top: 1px dashed var(--border); }
    .offer-pills { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
    .offer-chip { border: 1px dashed var(--indigo-mid); background: var(--lavender); color: var(--indigo); border-radius: 8px; padding: 4px 8px; font-size: 0.75rem; font-weight: 700; cursor: pointer; }
    .offer-chip.selected { background: var(--indigo); color: #fff; border-style: solid; }
    .drawer-foot { border-top: 1px solid var(--border); padding: 16px 20px; background: #FAFBFD; display: flex; flex-direction: column; gap: 8px; }
    .summary-line { display: flex; justify-content: space-between; font-size: 0.88rem; color: #334155; }
    .summary-line.savings { color: #059669; font-weight: 600; }
    .summary-line.total { font-size: 1.02rem; font-weight: 800; color: var(--navy); padding-top: 6px; border-top: 1px dashed var(--border); }
    .free-tag { color: #059669; font-weight: 700; }
    .drawer-cta-row { display: flex; gap: 8px; margin-top: 6px; }

    .pin-result { margin-top: 14px; padding: 12px; border-radius: 10px; font-size: 0.88rem; }
    .pin-result.ok { background: #ECFDF5; border: 1px solid #A7F3D0; color: #065F46; }
    .pin-result.bad { background: var(--blush); border: 1px solid #FECACA; color: #991B1B; }
    .pin-result p { margin: 4px 0; }
    .quick-cities { margin-top: 16px; }
    .city-chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 8px; }
    .city-chips button { background: #F1F5F9; border: 1px solid var(--border); border-radius: 999px; padding: 5px 12px; font-size: 0.8rem; cursor: pointer; }
    .city-chips button:hover { background: var(--lavender); border-color: var(--indigo-mid); }

    @media (min-width: 1120px) { .brand-sub { display: flex; } }
    @media (max-width: 980px) {
      .location-btn { display: none; }
      .phone-pill span:last-child { display: none; }
      .footer-grid { grid-template-columns: 1fr 1fr; }
      .menu-toggle { display: inline-flex; }
      .nav-row { display: none; }
      .nav-row.open { display: block; }
      .nav-inner { flex-direction: column; align-items: flex-start; padding: 10px 14px; }
      .main-nav { flex-direction: column; align-items: flex-start; gap: 4px; width: 100%; }
    }
    @media (max-width: 720px) {
      .top-bar { flex-wrap: wrap; }
      .search-wrap { order: 3; max-width: 100%; width: 100%; }
      .footer-grid { grid-template-columns: 1fr; }
      .footer-bottom-inner { padding-right: 0; }
    }
  `]
})
export class AppComponent {
  private api = inject(ApiService);
  private router = inject(Router);
  cart = inject(CartService);
  curr = inject(CurrencyService);
  site = inject(SiteConfigService);
  notif = inject(NotificationService);

  minSearchChars = APP_CONSTANTS.LIMITS.MIN_SEARCH_CHARS;
  isStaffRoute = signal(typeof window !== 'undefined' && window.location.pathname.startsWith('/staff'));
  year = new Date().getFullYear();

  constructor() {
    this.router.events.pipe(filter(e => e instanceof NavigationEnd)).subscribe(e => {
      this.isStaffRoute.set(e.urlAfterRedirects.startsWith('/staff'));
    });
  }
  searchText = '';
  searchFocused = signal(false);
  searching = signal(false);
  searchResults = signal<{ tests: LabTest[]; packages: HealthPackage[] }>({ tests: [], packages: [] });
  mobileMenu = signal(false);

  notifPhoneInput = this.notif.phone();
  pincodeInput = '';
  checkingPin = signal(false);
  pincodeResult = signal<{ serviceable: boolean; message: string; earliestSlot?: string } | null>(null);

  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  @HostListener('document:click')
  closeDropdown() {
    this.searchFocused.set(false);
  }

  openLocationModal() {
    this.pincodeInput = this.cart.location().pincode;
    this.cart.locationModalOpen.set(true);
  }

  linkNotifPhone() {
    this.notif.setCustomerPhone(this.notifPhoneInput);
  }

  onSearchInput() {
    const q = this.searchText.trim();
    if (this.searchTimer) clearTimeout(this.searchTimer);
    if (q.length < this.minSearchChars) {
      this.searchResults.set({ tests: [], packages: [] });
      return;
    }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => {
      this.api.search(q).subscribe({
        next: res => {
          this.searchResults.set(res);
          this.searching.set(false);
        },
        error: () => this.searching.set(false)
      });
    }, APP_CONSTANTS.TIMING.SEARCH_DEBOUNCE_MS);
  }

  submitSearch() {
    const q = this.searchText.trim();
    this.searchFocused.set(false);
    this.router.navigate(['/tests'], q ? { queryParams: { q } } : {});
  }

  goTo(path: string) {
    this.searchFocused.set(false);
    this.router.navigate([path]);
  }

  addPackageFromSearch(p: HealthPackage) {
    this.cart.addPackage(p, true);
    this.searchFocused.set(false);
  }

  addTestFromSearch(t: LabTest) {
    this.cart.addTest(t, true);
    this.searchFocused.set(false);
  }

  verifyPincode() {
    const pin = this.pincodeInput.trim();
    if (!pin) return;
    this.checkingPin.set(true);
    this.api.checkPincode(pin).subscribe({
      next: res => {
        this.pincodeResult.set(res);
        this.checkingPin.set(false);
        if (res.serviceable) {
          const cityLabel = res.city || (res.region ? res.region.split('/')[0].trim() : '');
          this.cart.setLocation(res.pincode, cityLabel);
        }
      },
      error: () => {
        this.pincodeResult.set({ serviceable: false, message: 'Unable to check pincode right now.' });
        this.checkingPin.set(false);
      }
    });
  }

  selectQuickCity(pin: string, city: string) {
    this.pincodeInput = pin;
    this.cart.setLocation(pin, city);
    this.verifyPincode();
  }
}
