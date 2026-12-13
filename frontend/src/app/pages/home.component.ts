import { Component, OnDestroy, OnInit, computed, effect, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { retry } from 'rxjs';
import { ApiService, HealthPackage, HeroOfferSlide, HomePayload, LabTest, PromoOffer } from '../core/api.service';
import { CartService } from '../core/cart.service';
import { CurrencyService } from '../core/currency.service';
import { SiteConfigService } from '../core/site-config.service';
import { NotificationService } from '../core/notification.service';
import { APP_CONSTANTS, resolveApiUrl } from '../core/constant';

@Component({
  selector: 'app-home',
  imports: [RouterLink, FormsModule],
  template: `
    <!-- 1. HERO SECTION: Dynamic Slides from cms.hero_offer_slide + Tabbed Booking / Prescription Card -->
    <section class="hero-band">
      <div class="container hero-grid">
        <div class="hero-carousel">
          @if (currentSlide(); as slide) {
            @if (slide.posterMode === 'FULL_POSTER' && slide.imageUrl) {
              <div class="hero-slide poster-full-slide">
                <a [routerLink]="slide.ctaRoute || '/packages'" [queryParams]="site.parseQuery(slide.ctaQuery)" class="poster-full-link">
                  <img [src]="slideImageUrl(slide)" [alt]="slide.title" class="poster-full-img" />
                </a>
                <div class="poster-overlay-controls">
                  <div class="dots">
                    @for (s of heroSlides(); track s.id; let idx = $index) {
                      <button type="button" class="dot" [class.active]="activeSlide() === idx" (click)="setSlide(idx)" [attr.aria-label]="'Slide ' + (idx + 1)"></button>
                    }
                  </div>
                  <div class="slide-arrows">
                    <button type="button" (click)="prevSlide()" aria-label="Previous slide">‹</button>
                    <button type="button" (click)="nextSlide()" aria-label="Next slide">›</button>
                  </div>
                </div>
              </div>
            } @else {
              <div class="hero-slide" [class]="slide.themeClass" [style.background-image]="slideOverlayBg(slide)" [style.background-size]="slide.posterMode === 'IMAGE_OVERLAY' && slide.imageUrl ? 'cover' : ''" [style.background-position]="slide.posterMode === 'IMAGE_OVERLAY' && slide.imageUrl ? 'center' : ''">
                <div>
                  <div class="slide-badge-row">
                    @if (slide.badgePrimary) {
                      <span class="pill-tag">{{ slide.badgePrimary }}</span>
                    }
                    @if (slide.badgeSecondary) {
                      <span class="pill-tag" [class.gold]="slide.badgeSecondaryStyle === 'gold'" [class.coral]="slide.badgeSecondaryStyle === 'coral'">
                        {{ slide.badgeSecondary }}
                      </span>
                    }
                  </div>
                  <h1>{{ slide.title }}</h1>
                  <p class="slide-copy">{{ slide.subtitle }}</p>

                  @if (slide.chipTags) {
                    <div class="organ-chips">
                      @for (chip of splitPipe(slide.chipTags); track chip) {
                        <span>{{ chip }}</span>
                      }
                    </div>
                  }

                  @if (slide.showFeaturedPackages) {
                    <div class="hero-mini-packs">
                      @for (p of slidePackages(slide); track p.id) {
                        <button type="button" class="mini-pack" (click)="quickSelectPackage(p)">
                          <span class="mp-name">{{ p.name }}</span>
                          <span class="mp-meta">{{ p.parametersCount }} Tests</span>
                          <span class="mp-price tabular">{{ curr.format(p.price) }}</span>
                        </button>
                      }
                    </div>
                  }

                  @if (slide.ctaLabel && slide.ctaRoute) {
                    <div style="margin-top:16px">
                      <a [routerLink]="slide.ctaRoute" [queryParams]="site.parseQuery(slide.ctaQuery)" class="btn btn-coral">
                        {{ slide.ctaLabel }}
                      </a>
                    </div>
                  }
                </div>

                <div>
                  @if (slide.trustItems) {
                    <div class="hero-trust-strip">
                      @for (ti of splitPipe(slide.trustItems); track ti) {
                        <span>{{ ti }}</span>
                      }
                    </div>
                  }

                  <div class="carousel-controls">
                    <div class="dots">
                      @for (s of heroSlides(); track s.id; let idx = $index) {
                        <button type="button" class="dot" [class.active]="activeSlide() === idx" (click)="setSlide(idx)" [attr.aria-label]="'Slide ' + (idx + 1)"></button>
                      }
                    </div>
                    <div class="slide-arrows">
                      <button type="button" (click)="prevSlide()" aria-label="Previous slide">‹</button>
                      <button type="button" (click)="nextSlide()" aria-label="Next slide">›</button>
                    </div>
                  </div>
                </div>
              </div>
            }
          } @else {
            <div class="hero-slide slide-theme-0">
              <h1>Loading Aarogyam Diagnostics...</h1>
            </div>
          }
        </div>

        <!-- Right: Dual-Mode Action Card -->
        <div class="hero-card" id="hero-book">
          <div class="hc-tabs">
            <button type="button" [class.active]="heroTab() === 'BOOK'" (click)="heroTab.set('BOOK')">
              Book Now, Pay Later!
            </button>
            <button type="button" [class.active]="heroTab() === 'RX'" (click)="heroTab.set('RX')">
              Upload Prescription
            </button>
          </div>

          @if (heroTab() === 'BOOK') {
            <div class="hc-body">
              @if (heroBookingId()) {
                <div class="success-box">
                  <div class="ok-icon">✅</div>
                  <h3>Slot Request Confirmed!</h3>
                  <p>Booking ID: <strong>#{{ heroBookingId() }}</strong></p>
                  <p class="muted">Our phlebotomist coordinator will call you shortly to confirm your free home sample collection.</p>
                  <div style="display:flex;gap:8px;justify-content:center;margin-top:12px;flex-wrap:wrap">
                    <a routerLink="/reports" [queryParams]="{ bookingId: heroBookingId() }" class="btn btn-indigo btn-sm">Track Booking</a>
                    <button type="button" class="btn btn-outline-indigo btn-sm" (click)="resetHeroBooking()">Book Another</button>
                  </div>
                </div>
              } @else {
                <div class="hc-step-head">
                  <div>
                    <h3>Book Your Test</h3>
                    <small class="muted">Hassle-free doorstep sample collection</small>
                  </div>
                  <span class="step-pill">Step: {{ heroStep() }} / 3</span>
                </div>

                @if (heroStep() === 1) {
                  <div class="hc-form">
                    <div>
                      <label>Pincode *</label>
                      <input [(ngModel)]="quickBook.pincode" maxlength="6" placeholder="Enter 6-digit Pincode" />
                    </div>
                    <div>
                      <label>Mobile Number *</label>
                      <div class="phone-input-wrap">
                        <span>+91</span>
                        <input [(ngModel)]="quickBook.phone" maxlength="10" placeholder="10-digit Mobile Number" />
                      </div>
                    </div>
                    <div>
                      <label>Patient Name *</label>
                      <input [(ngModel)]="quickBook.patientName" placeholder="Full Name" />
                    </div>
                    @if (heroBookError()) { <span class="error">{{ heroBookError() }}</span> }
                    <button type="button" class="btn btn-coral btn-full" (click)="goHeroStep2()">
                      Proceed to Select Test →
                    </button>
                  </div>
                } @else if (heroStep() === 2) {
                  <div class="hc-form">
                    <div>
                      <label>Select Health Package / Test *</label>
                      <select [(ngModel)]="quickBook.packageId">
                        @for (p of allPackages(); track p.id) {
                          <option [ngValue]="p.id">{{ p.name }} ({{ p.parametersCount }} Tests) — {{ curr.format(p.price) }}</option>
                        }
                      </select>
                    </div>
                    <div>
                      <label>Number of Patients</label>
                      <select [(ngModel)]="quickBook.patientCount">
                        @for (pc of site.lookupList('PATIENT_COUNT'); track pc.id) {
                          <option [ngValue]="+pc.optionCode">{{ pc.optionLabel }}</option>
                        }
                      </select>
                    </div>
                    <div class="hc-note">
                      <span>🛡️</span>
                      <span>Free home sample collection &amp; pay via UPI/Cash after collection.</span>
                    </div>
                    @if (heroBookError()) { <span class="error">{{ heroBookError() }}</span> }
                    <div class="hc-btn-row">
                      <button type="button" class="btn btn-outline-indigo" (click)="heroStep.set(1)">← Back</button>
                      <button type="button" class="btn btn-coral" style="flex:1" (click)="heroStep.set(3)">Choose Slot →</button>
                    </div>
                  </div>
                } @else {
                  <div class="hc-form">
                    <div class="two-col-mini">
                      <div>
                        <label>Preferred Date *</label>
                        <input type="date" [(ngModel)]="quickBook.preferredDate" [min]="today" />
                      </div>
                      <div>
                        <label>Time Slot *</label>
                        <select [(ngModel)]="quickBook.timeSlot">
                          @for (sl of site.slots(); track sl.id) {
                            <option [value]="sl.slotValue">{{ sl.slotLabel }}</option>
                          }
                        </select>
                      </div>
                    </div>
                    <div>
                      <label>Collection Address *</label>
                      <textarea rows="2" [(ngModel)]="quickBook.address" placeholder="House/Flat No, Society, Landmark"></textarea>
                    </div>
                    @if (heroBookError()) { <span class="error">{{ heroBookError() }}</span> }
                    <div class="hc-btn-row">
                      <button type="button" class="btn btn-outline-indigo" (click)="heroStep.set(2)">← Back</button>
                      <button type="button" class="btn btn-indigo" style="flex:1" [disabled]="heroBookingBusy()" (click)="submitHeroBooking()">
                        {{ heroBookingBusy() ? 'Confirming...' : 'Confirm Booking' }}
                      </button>
                    </div>
                  </div>
                }
              }
            </div>
          } @else {
            <div class="rx-header">
              <strong>BOOK TEST VIA PRESCRIPTION</strong>
              <small>Don't know which test? Upload your prescription and our team will call you.</small>
            </div>
            <div class="hc-body">
              @if (rxDoneId()) {
                <div class="success-box">
                  <div class="ok-icon">📄</div>
                  <h3>Prescription Received!</h3>
                  <p>Reference ID: <strong>#RX-{{ rxDoneId() }}</strong></p>
                  <p class="muted">Our diagnostic advisor will review your prescription and call you within 15 minutes.</p>
                  <button type="button" class="btn btn-indigo btn-sm" style="margin-top:10px" (click)="resetRx()">Upload Another</button>
                </div>
              } @else {
                <div class="hc-form">
                  <label class="dropzone" (dragover)="$event.preventDefault()" (drop)="onRxDrop($event)">
                    <input type="file" [accept]="rxAccept" (change)="onRxFileSelect($event)" hidden />
                    @if (rxFile()) {
                      <span class="dz-file">📎 {{ rxFile()!.name }} ({{ formatKb(rxFile()!.size) }})</span>
                    } @else {
                      <span class="dz-title">⬆️ Upload Prescription *</span>
                      <small class="muted">Drag &amp; drop JPG, PNG or PDF (Max 10MB)</small>
                    }
                  </label>
                  <div class="two-col-mini">
                    <div>
                      <label>Name *</label>
                      <input [(ngModel)]="rxForm.patientName" placeholder="Patient Name" />
                    </div>
                    <div>
                      <label>Pincode *</label>
                      <input [(ngModel)]="rxForm.pincode" maxlength="6" placeholder="6-Digit Pincode" />
                    </div>
                  </div>
                  <div class="two-col-mini">
                    <div>
                      <label>Mobile No *</label>
                      <input [(ngModel)]="rxForm.phone" maxlength="10" placeholder="10-Digit Mobile" />
                    </div>
                    <div>
                      <label>Email</label>
                      <input [(ngModel)]="rxForm.email" type="email" placeholder="Optional" />
                    </div>
                  </div>
                  @if (rxError()) { <span class="error">{{ rxError() }}</span> }
                  <button type="button" class="btn btn-indigo btn-full" [disabled]="rxBusy()" (click)="submitPrescription()">
                    {{ rxBusy() ? 'Uploading...' : 'Submit Prescription' }}
                  </button>
                </div>
              }
            </div>
          }
        </div>
      </div>
    </section>

    <!-- DYNAMIC SECTIONS: Ordered & Configured from cms.home_section -->
    @if (home(); as h) {
      @for (sec of h.sections; track sec.sectionKey) {
        @switch (sec.sectionKey) {

          @case ('WHY_CHOOSE') {
            <section class="why-band">
              <div class="container">
                <h2 class="why-title">{{ sec.title }}</h2>
                <div class="why-grid">
                  @for (m of h.whyChooseMetrics; track m.id) {
                    <div class="why-stat">
                      <strong>{{ m.metricValue }}</strong>
                      <span>{{ m.metricTitle }}</span>
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @case ('PROMO_OFFERS') {
            @if (h.offers.length > 0) {
              <section class="section-pad soft-tint">
                <div class="container">
                  <div class="section-header">
                    <div>
                      <h2 class="section-title">{{ sec.title }}</h2>
                      @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                    </div>
                    @if (sec.ctaLabel && sec.ctaRoute) {
                      <a [routerLink]="sec.ctaRoute" [queryParams]="site.parseQuery(sec.ctaQuery)" class="btn btn-outline-coral btn-sm">{{ sec.ctaLabel }}</a>
                    }
                  </div>
                  <div class="offers-grid">
                    @for (o of h.offers; track o.id) {
                      <div class="offer-card">
                        <div class="oc-top">
                          <span class="badge badge-coral">{{ o.badgeText }}</span>
                          <span class="oc-code">{{ o.code }}</span>
                        </div>
                        <h4>{{ o.title }}</h4>
                        <p class="muted">{{ o.description }}</p>
                        <div class="oc-foot">
                          <small class="muted">Min order: {{ curr.format(o.minOrderAmount) }} · Max save: {{ curr.format(o.maxDiscount) }}</small>
                          <button type="button" class="btn btn-indigo-mid btn-sm" (click)="applyPromoAndBook(o)">
                            {{ cart.selectedPromoCode() === o.code ? '✓ Applied' : 'Apply Offer' }}
                          </button>
                        </div>
                      </div>
                    }
                  </div>
                </div>
              </section>
            }
          }

          @case ('FLAGSHIP_PACKAGES') {
            <section class="section-pad" [class.soft-tint]="sec.themeVariant === 'tint'">
              <div class="container">
                <div class="section-header">
                  <div>
                    <h2 class="section-title">{{ sec.title }}</h2>
                    @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                  </div>
                  <div class="section-actions">
                    @if (cart.compareIds().length >= 2) {
                      <button type="button" class="btn btn-coral btn-sm" (click)="compareModalOpen.set(true)">
                        Compare Now ({{ cart.compareIds().length }}) &gt;
                      </button>
                    }
                    <div class="arrow-group">
                      <button type="button" class="round-arrow" (click)="scrollEl('flagshipRow', -340)" aria-label="Scroll left">‹</button>
                      <button type="button" class="round-arrow" (click)="scrollEl('flagshipRow', 340)" aria-label="Scroll right">›</button>
                    </div>
                    @if (sec.ctaLabel && sec.ctaRoute) {
                      <a [routerLink]="sec.ctaRoute" [queryParams]="site.parseQuery(sec.ctaQuery)" class="btn btn-outline-indigo btn-sm">{{ sec.ctaLabel }}</a>
                    }
                  </div>
                </div>

                <div id="flagshipRow" class="h-carousel">
                  @for (p of flagshipPackages(); track p.id) {
                    <article class="pkg-card">
                      <div class="pkg-top-bar">
                        <div class="pkg-icon-badge">🩺</div>
                        <div class="pkg-head-text">
                          <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap">
                            <h3>{{ p.name }} @if (p.fastingRequired) { <span class="red-star">*</span> }</h3>
                            @if (p.offerBadge) {
                              <span class="badge badge-gold">{{ p.offerBadge }}</span>
                            }
                          </div>
                          <small>{{ p.idealFor || 'Preventive Health Profile' }}</small>
                        </div>
                      </div>

                      <button type="button" class="includes-link" (click)="inspectPackage.set(p)">
                        {{ p.parametersCount }} Tests: {{ p.includes }}
                      </button>

                      <p class="pkg-desc">{{ p.description }}</p>

                      <div class="pkg-meta-chips">
                        <span class="badge badge-indigo">{{ p.parametersCount }} Parameters</span>
                        <span class="badge badge-teal">⏱ {{ p.reportTime }}</span>
                      </div>

                      <div class="pkg-price-row">
                        <div>
                          <span class="price">{{ curr.format(p.price) }}</span>
                          @if (p.mrp > p.price) {
                            <span class="mrp">{{ curr.format(p.mrp) }}</span>
                            <span class="off-tag">{{ discountPct(p.price, p.mrp) }}% OFF</span>
                          }
                        </div>
                      </div>

                      <div class="pkg-foot">
                        <label class="compare-check">
                          <input type="checkbox" [checked]="cart.compareIds().includes(p.id)" (change)="onToggleCompare(p.id, $event)" />
                          <span>Compare</span>
                          <span class="fast-tag">· {{ p.fastingRequired ? 'Fasting: Yes' : 'Fasting: No' }}</span>
                        </label>
                        <div class="pkg-btns">
                          <button type="button" class="btn btn-indigo-mid btn-sm" (click)="cart.addPackage(p)">
                            {{ cart.isInCart('PACKAGE', p.id) ? '✓ Added' : '+ Cart' }}
                          </button>
                          <a routerLink="/book" [queryParams]="{ type: 'PACKAGE', id: p.id }" class="btn btn-coral btn-sm">Book Now</a>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              </div>
            </section>
          }

          @case ('WELLNESS_PROFILES') {
            <section class="section-pad" [class.soft-tint]="sec.themeVariant === 'tint'">
              <div class="container">
                <div class="section-header">
                  <div>
                    <h2 class="section-title">{{ sec.title }}</h2>
                    @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                  </div>
                  <div class="section-actions">
                    <div class="arrow-group">
                      <button type="button" class="round-arrow" (click)="scrollEl('wellnessRow', -340)" aria-label="Scroll left">‹</button>
                      <button type="button" class="round-arrow" (click)="scrollEl('wellnessRow', 340)" aria-label="Scroll right">›</button>
                    </div>
                    @if (sec.ctaLabel && sec.ctaRoute) {
                      <a [routerLink]="sec.ctaRoute" [queryParams]="site.parseQuery(sec.ctaQuery)" class="btn btn-outline-indigo btn-sm">{{ sec.ctaLabel }}</a>
                    }
                  </div>
                </div>

                <div id="wellnessRow" class="h-carousel">
                  @for (p of wellnessPackages(); track p.id) {
                    <article class="compact-card">
                      <div class="cc-head">
                        <div class="cc-icon pink">💓</div>
                        <div class="cc-title">
                          <h4>{{ p.name }} ({{ p.parametersCount }})@if (p.fastingRequired) {<span class="red-star">*</span>}</h4>
                          <small>{{ p.offerBadge ? p.offerBadge + ' · ' : '' }}{{ p.reportTime }}</small>
                        </div>
                      </div>
                      <p class="cc-desc">{{ p.description }}</p>
                      <button type="button" class="includes-mini" (click)="inspectPackage.set(p)">View included parameters ›</button>
                      <div class="cc-foot">
                        <div>
                          <span class="price">{{ curr.format(p.price) }}</span>
                          @if (p.mrp > p.price) { <span class="mrp">{{ curr.format(p.mrp) }}</span> }
                        </div>
                        <button type="button" class="btn btn-indigo-mid btn-sm" (click)="cart.addPackage(p)">
                          {{ cart.isInCart('PACKAGE', p.id) ? '✓ In Cart' : 'Book Now' }}
                        </button>
                      </div>
                    </article>
                  }
                </div>
              </div>
            </section>
          }

          @case ('LAB_TESTS') {
            <section class="section-pad" [class.soft-tint]="sec.themeVariant === 'tint'">
              <div class="container">
                <div class="section-header">
                  <div>
                    <h2 class="section-title">{{ sec.title }}</h2>
                    @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                  </div>
                  @if (sec.ctaLabel && sec.ctaRoute) {
                    <a [routerLink]="sec.ctaRoute" [queryParams]="site.parseQuery(sec.ctaQuery)" class="btn btn-outline-indigo btn-sm">{{ sec.ctaLabel }}</a>
                  }
                </div>

                <div class="filter-pills">
                  @for (cat of testCategories(); track cat) {
                    <button type="button" [class.active]="selectedTestCat() === cat" (click)="selectedTestCat.set(cat)">
                      {{ cat }}
                    </button>
                  }
                </div>

                <div class="tests-grid">
                  @for (t of filteredTests().slice(0, 8); track t.id) {
                    <article class="compact-card">
                      <div class="cc-head">
                        <div class="cc-icon lav">🧪</div>
                        <div class="cc-title">
                          <h4>{{ t.name }}@if (t.fastingRequired) {<span class="red-star">*</span>}</h4>
                          <small>{{ t.category }} · {{ t.sampleType || 'Blood' }} · {{ t.reportTime }}</small>
                        </div>
                      </div>
                      <p class="cc-desc">{{ t.description }}</p>
                      <div class="cc-foot">
                        <span class="price">{{ curr.format(t.price) }}</span>
                        <div style="display:flex;gap:6px">
                          <button type="button" class="btn btn-outline-indigo btn-sm" (click)="cart.addTest(t)">
                            {{ cart.isInCart('TEST', t.id) ? '✓ Added' : '+ Cart' }}
                          </button>
                          <a routerLink="/book" [queryParams]="{ type: 'TEST', id: t.id }" class="btn btn-indigo-mid btn-sm">Book</a>
                        </div>
                      </div>
                    </article>
                  }
                </div>
              </div>
            </section>
          }

          @case ('HOW_IT_WORKS') {
            <section class="section-pad" [class.soft-tint]="sec.themeVariant === 'tint'">
              <div class="container">
                <div class="center-head">
                  <h2 class="section-title">{{ sec.title }}</h2>
                  @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                </div>
                <div class="steps-grid">
                  @for (st of h.workflowSteps; track st.id) {
                    <div class="step-card">
                      <div class="step-icon">{{ st.icon }}</div>
                      <span class="step-num">{{ st.stepLabel }}</span>
                      <h4>{{ st.title }}</h4>
                      <p>{{ st.description }}</p>
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @case ('ADVANTAGES') {
            <section class="section-pad" [class.soft-tint]="sec.themeVariant === 'tint'">
              <div class="container">
                <div class="center-head">
                  <h2 class="section-title">{{ sec.title }}</h2>
                  @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                </div>
                <div class="adv-grid">
                  @for (adv of h.advantages; track adv.id) {
                    <div class="adv-card">
                      <div class="adv-top">
                        <span class="adv-num">{{ adv.codeNumber }}</span>
                        <span class="adv-ico">{{ adv.icon }}</span>
                      </div>
                      <h4>{{ adv.title }}</h4>
                      <p>{{ adv.description }}</p>
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @case ('INFRASTRUCTURE') {
            <section class="section-pad infra-band">
              <div class="container">
                <div class="section-header">
                  <div>
                    <h2 class="section-title">{{ sec.title }}</h2>
                    @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                  </div>
                  @if (sec.ctaLabel && sec.ctaRoute) {
                    <a [routerLink]="sec.ctaRoute" class="btn btn-coral">{{ sec.ctaLabel }}</a>
                  }
                </div>
                <div class="infra-grid">
                  @for (inf of h.infraMetrics; track inf.id) {
                    <div class="infra-card">
                      <div class="infra-top">
                        <strong>{{ inf.metricValue }}</strong>
                        <span>{{ inf.icon }}</span>
                      </div>
                      <h4>{{ inf.metricTitle }}</h4>
                      <p>{{ inf.description }}</p>
                    </div>
                  }
                </div>
              </div>
            </section>
          }

          @case ('FAQS') {
            <section class="section-pad">
              <div class="container faq-container">
                <div class="center-head">
                  <h2 class="section-title">{{ sec.title }}</h2>
                  @if (sec.subtitle) { <p class="section-sub">{{ sec.subtitle }}</p> }
                </div>
                <div class="faq-list">
                  @for (item of visibleFaqs(); track item.id; let i = $index) {
                    <div class="faq-item" [class.open]="openFaq() === i">
                      <button type="button" class="faq-q" (click)="toggleFaq(i)">
                        <span>{{ item.question }}</span>
                        <span class="faq-chev">{{ openFaq() === i ? '−' : '+' }}</span>
                      </button>
                      @if (openFaq() === i) {
                        <div class="faq-a">{{ item.answer }}</div>
                      }
                    </div>
                  }
                </div>
                @if (h.faqs.length > 5) {
                  <div style="text-align:right;margin-top:14px">
                    <button type="button" class="btn btn-outline-coral btn-sm" (click)="showAllFaqs.set(!showAllFaqs())">
                      {{ showAllFaqs() ? 'Show Fewer Questions' : 'Show More FAQs' }}
                    </button>
                  </div>
                }
              </div>
            </section>
          }

          @case ('BOTTOM_CTA') {
            <section class="container">
              <div class="dark-cta-banner">
                <div>
                  <span class="eyebrow">{{ site.setting('ctaEyebrow') }}</span>
                  <h2>{{ sec.title }}</h2>
                  <p>{{ sec.subtitle }}</p>
                  <div style="display:flex;gap:12px;flex-wrap:wrap;margin-top:16px">
                    <a [routerLink]="site.setting('ctaPrimaryRoute')" class="btn btn-coral">{{ site.setting('ctaPrimaryLabel') }}</a>
                    <a [routerLink]="site.setting('ctaSecondaryRoute')" class="btn btn-outline-indigo" style="background:transparent;color:#fff;border-color:rgba(255,255,255,.35)">
                      {{ site.setting('ctaSecondaryLabel') }}
                    </a>
                  </div>
                </div>
                <div class="banner-stat-box">
                  @for (cs of h.ctaStats; track cs.id) {
                    <div><strong>{{ cs.metricValue }}</strong><span>{{ cs.metricTitle }}</span></div>
                  }
                </div>
              </div>
            </section>
          }
        }
      }
    }

    <!-- Floating Compare Bar -->
    @if (cart.compareIds().length > 0) {
      <div class="compare-float">
        <span><strong>{{ cart.compareIds().length }}</strong> package(s) selected to compare (max 3)</span>
        <div style="display:flex;gap:8px">
          <button type="button" class="btn btn-outline-indigo btn-sm" (click)="cart.clearCompare()">Clear</button>
          <button type="button" class="btn btn-coral btn-sm" [disabled]="cart.compareIds().length < 2" (click)="compareModalOpen.set(true)">
            Compare Side-by-Side
          </button>
        </div>
      </div>
    }

    <!-- Package Details / Includes Modal -->
    @if (inspectPackage()) {
      <div class="modal-backdrop" (click)="inspectPackage.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:12px">
            <div>
              <span class="badge badge-indigo">{{ inspectPackage()!.parametersCount }} Parameters</span>
              <h3 style="margin:6px 0 4px;color:var(--indigo);font-size:1.3rem">{{ inspectPackage()!.name }}</h3>
              <p class="muted" style="margin:0">{{ inspectPackage()!.description }}</p>
            </div>
            <button type="button" class="close-btn" (click)="inspectPackage.set(null)">✕</button>
          </div>
          <hr style="border:0;border-top:1px solid var(--border);margin:14px 0">
          <div class="modal-meta">
            <span>🍽️ Fasting: <b>{{ inspectPackage()!.fastingRequired ? '10–12 Hrs Required' : 'Not Required' }}</b></span>
            <span>⏱ Report Time: <b>{{ inspectPackage()!.reportTime }}</b></span>
            <span>🎯 Ideal For: <b>{{ inspectPackage()!.idealFor || 'Adults' }}</b></span>
          </div>
          <h4 style="margin:14px 0 8px;color:var(--navy)">Included Profiles &amp; Parameters</h4>
          <p class="includes-full">{{ inspectPackage()!.includes }}</p>
          <div style="display:flex;justify-content:space-between;align-items:center;margin-top:18px;flex-wrap:wrap;gap:12px">
            <div>
              <span class="price">{{ curr.format(inspectPackage()!.price) }}</span>
              @if (inspectPackage()!.mrp > inspectPackage()!.price) {
                <span class="mrp">{{ curr.format(inspectPackage()!.mrp) }}</span>
              }
            </div>
            <div style="display:flex;gap:8px">
              <button type="button" class="btn btn-indigo-mid" (click)="cart.addPackage(inspectPackage()!); inspectPackage.set(null)">+ Add to Cart</button>
              <a routerLink="/book" [queryParams]="{ type: 'PACKAGE', id: inspectPackage()!.id }" class="btn btn-coral" (click)="inspectPackage.set(null)">Book Now</a>
            </div>
          </div>
        </div>
      </div>
    }

    <!-- Side-by-Side Compare Modal -->
    @if (compareModalOpen()) {
      <div class="modal-backdrop" (click)="compareModalOpen.set(false)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:14px">
            <h3 style="margin:0;color:var(--indigo)">Compare Aarogyam Packages</h3>
            <button type="button" class="close-btn" (click)="compareModalOpen.set(false)">✕</button>
          </div>
          <div style="overflow-x:auto">
            <table class="compare-table">
              <thead>
                <tr>
                  <th>Feature</th>
                  @for (p of comparedPackages(); track p.id) {
                    <th>{{ p.name }}</th>
                  }
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td><b>Offer Price</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td><span class="price">{{ curr.format(p.price) }}</span> <span class="mrp">{{ curr.format(p.mrp) }}</span></td>
                  }
                </tr>
                <tr>
                  <td><b>Total Parameters</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td><span class="badge badge-indigo">{{ p.parametersCount }} Tests</span></td>
                  }
                </tr>
                <tr>
                  <td><b>Fasting Required</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td>{{ p.fastingRequired ? 'Yes (10–12 hrs)' : 'No' }}</td>
                  }
                </tr>
                <tr>
                  <td><b>Report Time</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td>{{ p.reportTime }}</td>
                  }
                </tr>
                <tr>
                  <td><b>Ideal For</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td>{{ p.idealFor || 'All Adults' }}</td>
                  }
                </tr>
                <tr>
                  <td><b>Included Tests</b></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td style="font-size:.82rem;color:var(--muted)">{{ p.includes }}</td>
                  }
                </tr>
                <tr>
                  <td></td>
                  @for (p of comparedPackages(); track p.id) {
                    <td><button type="button" class="btn btn-coral btn-sm" (click)="cart.addPackage(p); compareModalOpen.set(false)">Add to Cart</button></td>
                  }
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>
    }
  `,
  styles: [`
    .hero-band {
      background: linear-gradient(135deg, #EEF3FB 0%, #FDF2F4 52%, #EEF0FC 100%);
      padding: 26px 0 34px;
      border-bottom: 1px solid var(--border);
    }
    .hero-grid {
      display: grid;
      grid-template-columns: 1.58fr 1fr;
      gap: 22px;
      align-items: stretch;
    }
    .hero-carousel { display: flex; }
    .hero-slide {
      flex: 1;
      border-radius: 18px;
      padding: 28px 28px 20px;
      color: #fff;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      position: relative;
      box-shadow: var(--shadow-md);
      overflow: hidden;
    }
    .slide-theme-0 { background: linear-gradient(135deg, #132554 0%, #1F3B82 55%, #0F5C6E 100%); }
    .slide-theme-1 { background: linear-gradient(135deg, #251E78 0%, #4338CA 60%, #7C2D5B 100%); }
    .slide-theme-2 { background: linear-gradient(135deg, #0E4D4A 0%, #163A70 65%, #312783 100%); }
    .poster-full-slide { padding: 0; min-height: 360px; background: #0F172A; }
    .poster-full-link { display: block; width: 100%; height: 100%; flex: 1; }
    .poster-full-img { display: block; width: 100%; height: 100%; min-height: 360px; max-height: 450px; object-fit: cover; }
    .poster-overlay-controls { position: absolute; inset: auto 0 0 0; display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: linear-gradient(transparent, rgba(15,23,42,0.75)); }

    .slide-badge-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }
    .pill-tag {
      background: rgba(255,255,255,0.16);
      border: 1px solid rgba(255,255,255,0.24);
      padding: 4px 12px;
      border-radius: 999px;
      font-size: 0.76rem;
      font-weight: 600;
    }
    .pill-tag.gold { background: #F59E0B; color: #111827; border-color: transparent; }
    .pill-tag.coral { background: var(--coral); color: #fff; border-color: transparent; }

    .hero-slide h1 { margin: 0 0 10px; font-size: 1.95rem; line-height: 1.2; font-weight: 800; }
    .slide-copy { margin: 0 0 16px; color: rgba(255,255,255,0.88); font-size: 0.95rem; max-width: 590px; }

    .hero-mini-packs {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 14px;
    }
    .mini-pack {
      background: rgba(11, 22, 54, 0.72);
      border: 1px solid rgba(255,255,255,0.18);
      border-radius: 12px;
      padding: 10px;
      color: #fff;
      text-align: left;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 3px;
      transition: transform 0.15s, border-color 0.15s;
    }
    .mini-pack:hover { transform: translateY(-2px); border-color: #F59E0B; }
    .mp-name { font-size: 0.78rem; font-weight: 700; line-height: 1.2; }
    .mp-meta { font-size: 0.7rem; color: #CBD5E1; }
    .mp-price { font-size: 0.98rem; font-weight: 800; color: #FBBF24; margin-top: 2px; }

    .hero-trust-strip {
      display: flex;
      flex-wrap: wrap;
      gap: 14px;
      font-size: 0.78rem;
      font-weight: 600;
      color: #E2E8F0;
      padding-top: 10px;
      border-top: 1px solid rgba(255,255,255,0.15);
    }
    .organ-chips { display: flex; flex-wrap: wrap; gap: 8px; }
    .organ-chips span {
      background: rgba(255,255,255,0.15);
      border: 1px solid rgba(255,255,255,0.2);
      padding: 6px 12px;
      border-radius: 10px;
      font-size: 0.82rem;
      font-weight: 600;
    }

    .carousel-controls {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 14px;
    }
    .dots { display: flex; gap: 6px; }
    .dot {
      width: 9px;
      height: 9px;
      border-radius: 999px;
      border: 0;
      background: rgba(255,255,255,0.38);
      cursor: pointer;
      transition: all 0.2s;
      padding: 0;
    }
    .dot.active { width: 26px; background: #fff; }
    .slide-arrows { display: flex; gap: 6px; }
    .slide-arrows button {
      width: 28px;
      height: 28px;
      border-radius: 50%;
      border: 1px solid rgba(255,255,255,0.3);
      background: rgba(0,0,0,0.2);
      color: #fff;
      font-size: 1.1rem;
      cursor: pointer;
    }

    /* Right Hero Card */
    .hero-card {
      background: #fff;
      border: 1px solid #D8E2F3;
      border-radius: 18px;
      box-shadow: var(--shadow-md);
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .hc-tabs {
      display: grid;
      grid-template-columns: 1fr 1fr;
      background: var(--ice);
      border-bottom: 1px solid var(--border);
    }
    .hc-tabs button {
      border: 0;
      background: transparent;
      padding: 13px 10px;
      font-weight: 700;
      font-size: 0.88rem;
      color: var(--muted);
      cursor: pointer;
      border-bottom: 3px solid transparent;
    }
    .hc-tabs button.active {
      background: #fff;
      color: var(--indigo);
      border-bottom-color: var(--coral);
    }
    .rx-header {
      background: var(--indigo);
      color: #fff;
      padding: 12px 18px;
      display: flex;
      flex-direction: column;
      gap: 2px;
    }
    .rx-header strong { font-size: 0.88rem; letter-spacing: 0.03em; }
    .rx-header small { font-size: 0.76rem; color: rgba(255,255,255,0.82); }
    .hc-body { padding: 18px; flex: 1; display: flex; flex-direction: column; justify-content: center; }
    .hc-step-head {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      padding-bottom: 12px;
      margin-bottom: 12px;
      border-bottom: 1px solid var(--border);
    }
    .hc-step-head h3 { margin: 0; color: var(--indigo); font-size: 1.15rem; }
    .step-pill {
      background: var(--lavender);
      color: var(--indigo);
      font-weight: 700;
      font-size: 0.78rem;
      padding: 4px 10px;
      border-radius: 999px;
    }
    .hc-form { display: flex; flex-direction: column; gap: 11px; }
    .phone-input-wrap {
      display: flex;
      align-items: center;
      border: 1px solid #CBD5E1;
      border-radius: 8px;
      overflow: hidden;
    }
    .phone-input-wrap span {
      background: #F1F5F9;
      padding: 10px 10px;
      font-weight: 600;
      font-size: 0.88rem;
      color: #475569;
      border-right: 1px solid #CBD5E1;
    }
    .phone-input-wrap input { border: 0; border-radius: 0; }
    .btn-full { width: 100%; }
    .hc-btn-row { display: flex; gap: 8px; }
    .two-col-mini { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
    .hc-note {
      display: flex;
      gap: 8px;
      align-items: center;
      background: var(--teal-soft);
      color: var(--teal);
      padding: 9px 11px;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 600;
    }
    .dropzone {
      border: 2px dashed #A5B4FC;
      border-radius: 12px;
      background: #F8FAFF;
      padding: 16px 12px;
      text-align: center;
      cursor: pointer;
      display: flex;
      flex-direction: column;
      gap: 4px;
      margin: 0;
    }
    .dropzone:hover { border-color: var(--indigo); background: var(--lavender); }
    .dz-title { font-weight: 700; color: var(--indigo); font-size: 0.9rem; }
    .dz-file { font-weight: 700; color: #059669; font-size: 0.85rem; word-break: break-all; }
    .success-box { text-align: center; padding: 14px 8px; }
    .ok-icon { font-size: 2.2rem; margin-bottom: 6px; }
    .success-box h3 { margin: 0 0 6px; color: var(--indigo); }

    /* Why Choose Us */
    .why-band { background: #fff; border-bottom: 1px solid var(--border); padding: 30px 0; }
    .why-title { text-align: center; margin: 0 0 20px; color: var(--navy); font-size: 1.45rem; }
    .why-grid { display: grid; grid-template-columns: repeat(5, 1fr); gap: 14px; }
    .why-stat {
      background: var(--bg);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 16px 12px;
      text-align: center;
      display: flex;
      flex-direction: column;
      gap: 4px;
    }
    .why-stat strong { font-size: 1.55rem; color: var(--indigo); font-weight: 800; }
    .why-stat span { font-size: 0.82rem; color: var(--muted); font-weight: 500; }

    /* Promo Offers Grid */
    .offers-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(265px, 1fr)); gap: 14px; }
    .offer-card {
      background: #fff;
      border: 1.5px dashed #C7D2FE;
      border-radius: 14px;
      padding: 16px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      box-shadow: var(--shadow-sm);
    }
    .oc-top { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
    .oc-code { font-family: monospace; font-weight: 800; font-size: 0.88rem; background: var(--ice); color: var(--indigo); padding: 3px 8px; border-radius: 6px; border: 1px solid #CBD5E1; }
    .offer-card h4 { margin: 0; color: var(--navy); font-size: 0.96rem; }
    .offer-card p { margin: 0; font-size: 0.83rem; flex: 1; }
    .oc-foot { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding-top: 8px; border-top: 1px solid #EEF2F7; }

    /* Sections & Carousels */
    .section-pad { padding: 44px 0; }
    .soft-tint { background: linear-gradient(180deg, #F8FAFF 0%, #FFF7F8 100%); border-top: 1px solid #EEF2F7; border-bottom: 1px solid #EEF2F7; }
    .section-actions { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
    .arrow-group { display: flex; gap: 6px; }
    .round-arrow {
      width: 34px;
      height: 34px;
      border-radius: 50%;
      border: 1px solid var(--border);
      background: #fff;
      font-size: 1.2rem;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      color: var(--indigo);
    }
    .round-arrow:hover { background: var(--lavender); }
    .red-star { color: var(--coral); font-weight: 800; }

    .h-carousel {
      display: flex;
      gap: 16px;
      overflow-x: auto;
      scroll-snap-type: x mandatory;
      padding-bottom: 8px;
      scrollbar-width: thin;
    }

    .pkg-card {
      flex: 0 0 340px;
      scroll-snap-align: start;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .pkg-top-bar {
      display: flex;
      gap: 10px;
      align-items: center;
      background: #F8FAFC;
      margin: -16px -16px 0;
      padding: 13px 16px;
      border-bottom: 1px solid #EEF2F7;
      border-radius: 14px 14px 0 0;
    }
    .pkg-icon-badge {
      width: 40px;
      height: 40px;
      border-radius: 10px;
      background: var(--blush);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      flex-shrink: 0;
    }
    .pkg-head-text h3 { margin: 0; font-size: 1rem; color: var(--navy); }
    .pkg-head-text small { color: var(--muted); font-size: 0.76rem; }
    .includes-link {
      border: 0;
      background: transparent;
      padding: 0;
      text-align: left;
      color: #2563EB;
      font-size: 0.82rem;
      font-weight: 600;
      cursor: pointer;
      display: -webkit-box;
      -webkit-line-clamp: 2;
      -webkit-box-orient: vertical;
      overflow: hidden;
    }
    .includes-link:hover { text-decoration: underline; }
    .pkg-desc { margin: 0; font-size: 0.85rem; color: var(--muted); flex: 1; }
    .pkg-meta-chips { display: flex; gap: 6px; flex-wrap: wrap; }
    .pkg-price-row { padding-top: 4px; }
    .pkg-foot {
      border-top: 1px solid #EEF2F7;
      padding-top: 10px;
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .compare-check {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.8rem;
      font-weight: 600;
      color: #475569;
      margin: 0;
      cursor: pointer;
    }
    .fast-tag { color: var(--muted); font-weight: 500; }
    .pkg-btns { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }

    /* Compact Cards */
    .compact-card {
      flex: 0 0 300px;
      scroll-snap-align: start;
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 16px;
      box-shadow: var(--shadow-sm);
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .cc-head { display: flex; gap: 10px; align-items: flex-start; }
    .cc-icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.15rem;
      flex-shrink: 0;
    }
    .cc-icon.pink { background: var(--blush); }
    .cc-icon.lav { background: var(--lavender); }
    .cc-title h4 { margin: 0; font-size: 0.96rem; color: var(--navy); line-height: 1.25; }
    .cc-title small { color: var(--muted); font-size: 0.76rem; }
    .cc-desc { margin: 0; font-size: 0.84rem; color: var(--muted); flex: 1; }
    .includes-mini { border: 0; background: transparent; padding: 0; text-align: left; color: var(--indigo-mid); font-size: 0.8rem; font-weight: 600; cursor: pointer; }
    .cc-foot {
      border-top: 1px solid #EEF2F7;
      padding-top: 10px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 8px;
    }

    .filter-pills { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 18px; }
    .filter-pills button {
      border: 1px solid var(--border);
      background: #fff;
      color: #334155;
      padding: 6px 14px;
      border-radius: 999px;
      font-size: 0.84rem;
      font-weight: 600;
      cursor: pointer;
    }
    .filter-pills button.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .tests-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(275px, 1fr));
      gap: 16px;
    }
    .tests-grid .compact-card { flex: unset; }

    /* Center Headings, How It Works, Advantages, Infra */
    .center-head { text-align: center; max-width: 680px; margin: 0 auto 28px; }
    .steps-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px; }
    .step-card {
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 22px 18px;
      text-align: center;
      box-shadow: var(--shadow-sm);
    }
    .step-icon {
      width: 58px;
      height: 58px;
      border-radius: 50%;
      background: var(--lavender);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.5rem;
      margin: 0 auto 10px;
    }
    .step-num { font-size: 0.72rem; font-weight: 800; color: var(--coral); letter-spacing: 0.08em; }
    .step-card h4 { margin: 4px 0 6px; color: var(--navy); }
    .step-card p { margin: 0; font-size: 0.85rem; color: var(--muted); }

    .adv-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 18px; }
    .adv-card {
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 20px 22px;
      box-shadow: var(--shadow-sm);
    }
    .adv-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .adv-num { font-size: 1.7rem; font-weight: 800; color: #C7D2FE; font-family: 'Plus Jakarta Sans', sans-serif; }
    .adv-ico {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid #C7D2FE;
      background: var(--lavender);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.15rem;
    }
    .adv-card h4 { margin: 0 0 6px; color: var(--navy); font-size: 1.05rem; }
    .adv-card p { margin: 0; color: var(--muted); font-size: 0.88rem; }

    .infra-band { background: linear-gradient(135deg, #FFF1F3 0%, #EEF2FF 100%); border-top: 1px solid var(--border); border-bottom: 1px solid var(--border); }
    .infra-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 18px; }
    .infra-card {
      background: #fff;
      border: 1px solid var(--border);
      border-radius: 14px;
      padding: 22px;
      box-shadow: var(--shadow-sm);
    }
    .infra-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
    .infra-top strong { font-size: 1.75rem; color: var(--indigo); font-weight: 800; }
    .infra-top span {
      width: 42px;
      height: 42px;
      border-radius: 10px;
      background: var(--lavender);
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.25rem;
    }
    .infra-card h4 { margin: 0 0 6px; color: var(--navy); }
    .infra-card p { margin: 0; font-size: 0.86rem; color: var(--muted); }

    /* FAQs */
    .faq-container { max-width: 860px; }
    .faq-list { border-top: 1px solid var(--border); }
    .faq-item { border-bottom: 1px solid var(--border); }
    .faq-q {
      width: 100%;
      border: 0;
      background: transparent;
      padding: 16px 4px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 12px;
      text-align: left;
      font-weight: 700;
      font-size: 0.98rem;
      color: var(--navy);
      cursor: pointer;
    }
    .faq-chev { font-size: 1.3rem; color: var(--coral); }
    .faq-a { padding: 0 4px 16px; color: var(--muted); font-size: 0.9rem; }

    /* Dark CTA Banner */
    .dark-cta-banner {
      background: linear-gradient(135deg, #181B24 0%, #232A3E 100%);
      color: #fff;
      border-radius: 18px;
      padding: 34px 36px;
      display: flex;
      justify-content: space-between;
      align-items: center;
      gap: 24px;
      flex-wrap: wrap;
      box-shadow: var(--shadow-lg);
      margin-top: 20px;
    }
    .eyebrow { color: #FBBF24; font-weight: 700; font-size: 0.86rem; text-transform: uppercase; letter-spacing: 0.06em; }
    .dark-cta-banner h2 { margin: 6px 0 8px; font-size: 1.75rem; }
    .dark-cta-banner p { margin: 0; color: #CBD5E1; max-width: 520px; }
    .banner-stat-box {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 14px;
      background: rgba(255,255,255,0.08);
      border: 1px solid rgba(255,255,255,0.14);
      border-radius: 14px;
      padding: 16px 20px;
      text-align: center;
    }
    .banner-stat-box strong { display: block; font-size: 1.3rem; color: #fff; }
    .banner-stat-box span { font-size: 0.76rem; color: #CBD5E1; }

    /* Compare Float + Modals */
    .compare-float {
      position: fixed;
      bottom: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--navy);
      color: #fff;
      padding: 12px 18px;
      border-radius: 999px;
      display: flex;
      align-items: center;
      gap: 16px;
      z-index: 65;
      box-shadow: var(--shadow-lg);
      font-size: 0.88rem;
      flex-wrap: wrap;
    }
    .close-btn { border: 1px solid var(--border); background: #fff; border-radius: 8px; width: 32px; height: 32px; cursor: pointer; font-weight: 700; }
    .modal-meta { display: flex; flex-wrap: wrap; gap: 16px; font-size: 0.86rem; color: #334155; }
    .includes-full { background: var(--bg); border: 1px solid var(--border); border-radius: 10px; padding: 14px; font-size: 0.9rem; color: #334155; margin: 0; }
    .compare-table { width: 100%; border-collapse: collapse; font-size: 0.88rem; }
    .compare-table th, .compare-table td { border: 1px solid var(--border); padding: 10px 12px; text-align: left; vertical-align: top; }
    .compare-table th { background: var(--ice); color: var(--indigo); }

    @media (max-width: 1040px) {
      .hero-grid { grid-template-columns: 1fr; }
      .why-grid { grid-template-columns: repeat(3, 1fr); }
      .steps-grid { grid-template-columns: repeat(2, 1fr); }
      .infra-grid { grid-template-columns: 1fr; }
    }
    @media (max-width: 700px) {
      .hero-slide h1 { font-size: 1.48rem; }
      .hero-mini-packs { grid-template-columns: repeat(2, 1fr); }
      .why-grid { grid-template-columns: repeat(2, 1fr); }
      .adv-grid { grid-template-columns: 1fr; }
      .steps-grid { grid-template-columns: 1fr; }
      .dark-cta-banner { padding: 24px 20px; }
    }
  `]
})
export class HomeComponent implements OnInit, OnDestroy {
  private api = inject(ApiService);
  private router = inject(Router);
  cart = inject(CartService);
  curr = inject(CurrencyService);
  site = inject(SiteConfigService);
  notif = inject(NotificationService);
  rxAccept = APP_CONSTANTS.RX_ACCEPT;

  home = signal<HomePayload | null>(null);
  activeSlide = signal(0);
  heroTab = signal<'BOOK' | 'RX'>('BOOK');
  heroStep = signal<1 | 2 | 3>(1);

  today = new Date().toISOString().slice(0, 10);

  quickBook = {
    pincode: '',
    phone: '',
    patientName: '',
    packageId: 0,
    patientCount: 1,
    preferredDate: this.today,
    timeSlot: '',
    address: ''
  };
  heroBookError = signal('');
  heroBookingBusy = signal(false);
  heroBookingId = signal<number | null>(null);

  rxFile = signal<File | null>(null);
  rxForm = {
    patientName: '',
    phone: '',
    email: '',
    pincode: ''
  };
  rxError = signal('');
  rxBusy = signal(false);
  rxDoneId = signal<number | null>(null);

  selectedTestCat = signal('All');
  inspectPackage = signal<HealthPackage | null>(null);
  compareModalOpen = signal(false);
  openFaq = signal<number | null>(0);
  showAllFaqs = signal(false);

  heroSlides = computed(() => this.home()?.heroSlides || []);
  currentSlide = computed(() => {
    const slides = this.heroSlides();
    return slides.length > 0 ? slides[this.activeSlide() % slides.length] : null;
  });
  allPackages = computed(() => this.home()?.packages || []);
  allTests = computed(() => this.home()?.tests || []);
  testCategories = computed(() => ['All', ...(this.home()?.testCategories || [])]);

  flagshipPackages = computed(() =>
    this.allPackages().filter(p => ['AAROGYAM', 'COUPLE', 'SENIOR', 'WOMEN'].includes(p.category))
  );
  wellnessPackages = computed(() =>
    this.allPackages().filter(p => p.category === 'WELLNESS')
  );
  filteredTests = computed(() => {
    const cat = this.selectedTestCat();
    const list = this.allTests();
    return cat === 'All' ? list : list.filter(t => t.category.toLowerCase() === cat.toLowerCase());
  });
  comparedPackages = computed(() =>
    this.allPackages().filter(p => this.cart.compareIds().includes(p.id))
  );
  visibleFaqs = computed(() => {
    const list = this.home()?.faqs || [];
    return this.showAllFaqs() ? list : list.slice(0, 5);
  });

  private slideTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    effect(() => {
      const locPin = this.cart.location().pincode;
      if (locPin && !this.quickBook.pincode) this.quickBook.pincode = locPin;
      if (locPin && !this.rxForm.pincode) this.rxForm.pincode = locPin;
      const slots = this.site.slots();
      if (slots.length > 0 && !this.quickBook.timeSlot) this.quickBook.timeSlot = slots[0].slotValue;
    });
  }

  ngOnInit() {
    this.api.siteHome().pipe(retry({ count: APP_CONSTANTS.TIMING.API_RETRY_COUNT, delay: APP_CONSTANTS.TIMING.API_RETRY_DELAY_MS })).subscribe(payload => {
      this.home.set(payload);
      if (payload.packages?.length > 0) this.quickBook.packageId = payload.packages[0].id;
    });
    this.slideTimer = setInterval(() => this.nextSlide(), APP_CONSTANTS.TIMING.HERO_SLIDE_MS);
  }

  ngOnDestroy() {
    if (this.slideTimer) clearInterval(this.slideTimer);
  }

  splitPipe(raw?: string | null): string[] {
    return raw ? raw.split('|').map(s => s.trim()).filter(Boolean) : [];
  }

  slidePackages(slide: HeroOfferSlide): HealthPackage[] {
    const filter = slide.packageCategoryFilter;
    const list = this.allPackages();
    const filtered = filter ? list.filter(p => p.category.toUpperCase() === filter.toUpperCase()) : list;
    return (filtered.length > 0 ? filtered : list).slice(0, 4);
  }

  setSlide(i: number) { this.activeSlide.set(i); }
  nextSlide() {
    const len = this.heroSlides().length || 1;
    this.activeSlide.update(v => (v + 1) % len);
  }
  prevSlide() {
    const len = this.heroSlides().length || 1;
    this.activeSlide.update(v => (v - 1 + len) % len);
  }

  quickSelectPackage(p: HealthPackage) {
    this.heroTab.set('BOOK');
    this.quickBook.packageId = p.id;
    this.heroStep.set(1);
    document.getElementById('hero-book')?.scrollIntoView({ behavior: 'smooth' });
  }

  applyPromoAndBook(offer: PromoOffer) {
    this.cart.setPromoCode(offer.code);
    this.router.navigate(['/book'], this.cart.items().length > 0 ? { queryParams: { mode: 'cart' } } : {});
  }

  goHeroStep2() {
    if (!APP_CONSTANTS.REGEX.PINCODE_6.test(this.quickBook.pincode.trim())) {
      this.heroBookError.set('Please enter a valid 6-digit pincode.');
      return;
    }
    if (!APP_CONSTANTS.REGEX.MOBILE_10.test(this.quickBook.phone.trim())) {
      this.heroBookError.set('Please enter a valid 10-digit Indian mobile number.');
      return;
    }
    if (!this.quickBook.patientName.trim()) {
      this.heroBookError.set('Please enter patient name.');
      return;
    }
    this.heroBookError.set('');
    if (this.site.slots().length > 0) this.quickBook.timeSlot = this.site.slots()[0].slotValue;
    this.heroStep.set(2);
  }

  submitHeroBooking() {
    if (!this.quickBook.address.trim()) {
      this.heroBookError.set('Please enter your sample collection address.');
      return;
    }
    this.heroBookError.set('');
    this.heroBookingBusy.set(true);
    const pkg = this.allPackages().find(p => p.id === Number(this.quickBook.packageId));
    const total = pkg ? Number(pkg.price) * this.quickBook.patientCount : undefined;

    this.api.book({
      patientName: this.quickBook.patientName.trim(),
      phone: this.quickBook.phone.trim(),
      pincode: this.quickBook.pincode.trim(),
      address: this.quickBook.address.trim(),
      itemType: 'PACKAGE',
      itemId: Number(this.quickBook.packageId),
      preferredDate: this.quickBook.preferredDate,
      timeSlot: this.quickBook.timeSlot,
      homeCollection: true,
      patientCount: this.quickBook.patientCount,
      itemsSummary: pkg ? `${pkg.name} x ${this.quickBook.patientCount}` : 'Health Package',
      totalAmount: total,
      paymentMode: this.site.defaultLookupCode('PAYMENT_MODE')
    }).subscribe({
      next: res => {
        this.heroBookingId.set(res.bookingId);
        this.heroBookingBusy.set(false);
        this.notif.setCustomerPhone(this.quickBook.phone.trim());
      },
      error: () => {
        this.heroBookError.set('Could not complete booking. Please verify your details and try again.');
        this.heroBookingBusy.set(false);
      }
    });
  }

  resetHeroBooking() {
    this.heroBookingId.set(null);
    this.heroStep.set(1);
    this.quickBook.phone = '';
    this.quickBook.patientName = '';
    this.quickBook.address = '';
  }

  onRxFileSelect(ev: Event) {
    const input = ev.target as HTMLInputElement;
    if (input.files && input.files[0]) this.setRxFile(input.files[0]);
  }

  onRxDrop(ev: DragEvent) {
    ev.preventDefault();
    if (ev.dataTransfer?.files && ev.dataTransfer.files[0]) this.setRxFile(ev.dataTransfer.files[0]);
  }

  private setRxFile(file: File) {
    if (file.size > APP_CONSTANTS.LIMITS.MAX_RX_FILE_BYTES) {
      this.rxError.set('File must be smaller than 10MB.');
      return;
    }
    this.rxError.set('');
    this.rxFile.set(file);
  }

  formatKb(bytes: number): string {
    return bytes > 1024 * 1024 ? `${(bytes / (1024 * 1024)).toFixed(1)} MB` : `${Math.round(bytes / 1024)} KB`;
  }

  submitPrescription() {
    if (!this.rxFile()) { this.rxError.set('Please upload a prescription image or PDF.'); return; }
    if (!this.rxForm.patientName.trim()) { this.rxError.set('Patient name is required.'); return; }
    if (!APP_CONSTANTS.REGEX.MOBILE_10.test(this.rxForm.phone.trim())) { this.rxError.set('Enter a valid 10-digit mobile number.'); return; }
    if (!APP_CONSTANTS.REGEX.PINCODE_6.test(this.rxForm.pincode.trim())) { this.rxError.set('Enter a valid 6-digit pincode.'); return; }

    this.rxError.set('');
    this.rxBusy.set(true);
    const fd = new FormData();
    fd.append('file', this.rxFile()!);
    fd.append('patientName', this.rxForm.patientName.trim());
    fd.append('phone', this.rxForm.phone.trim());
    fd.append('pincode', this.rxForm.pincode.trim());
    if (this.rxForm.email.trim()) fd.append('email', this.rxForm.email.trim());

    this.api.uploadPrescription(fd).subscribe({
      next: res => {
        this.rxDoneId.set(res.requestId);
        this.rxBusy.set(false);
      },
      error: err => {
        this.rxError.set(err?.error?.message || 'Upload failed. Please use JPG, PNG, or PDF.');
        this.rxBusy.set(false);
      }
    });
  }

  resetRx() {
    this.rxDoneId.set(null);
    this.rxFile.set(null);
    this.rxForm = { patientName: '', phone: '', email: '', pincode: this.cart.location().pincode };
  }

  scrollEl(id: string, delta: number) {
    document.getElementById(id)?.scrollBy({ left: delta, behavior: 'smooth' });
  }

  discountPct(price: number, mrp: number): number {
    if (!mrp || mrp <= price) return 0;
    return Math.round(((mrp - price) / mrp) * 100);
  }

  onToggleCompare(id: number, ev: Event) {
    const ok = this.cart.toggleCompare(id);
    if (!ok) {
      (ev.target as HTMLInputElement).checked = false;
      alert('You can compare up to 3 packages at a time.');
    }
  }

  toggleFaq(i: number) {
    this.openFaq.set(this.openFaq() === i ? null : i);
  }

  slideImageUrl(slide: HeroOfferSlide): string {
    return resolveApiUrl(slide.imageUrl);
  }

  slideOverlayBg(slide: HeroOfferSlide): string {
    if (slide.posterMode === 'IMAGE_OVERLAY' && slide.imageUrl) {
      return `linear-gradient(135deg, rgba(15, 23, 42, 0.82), rgba(15, 23, 42, 0.60)), url('${this.slideImageUrl(slide)}')`;
    }
    return '';
  }
}
