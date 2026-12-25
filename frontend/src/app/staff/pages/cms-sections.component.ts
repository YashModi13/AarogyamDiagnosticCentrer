import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';
import { resolveApiUrl } from '../../core/constant';

@Component({
  selector: 'app-cms-sections',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h2>Homepage Section Order &amp; Hero Slides (cms schema)</h2>
        <p class="muted">Reorder sections, update headings, or edit promotional hero banners shown on the public homepage</p>
      </div>
    </div>

    <!-- 1. Home Sections Order -->
    <div class="card" style="margin-bottom:22px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Homepage Section Structure &amp; Ordering (cms.home_section)</h3>
        <span class="pill pill-blue">Changes apply immediately to the public website</span>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Order</th><th>Section Key</th><th>Title &amp; Subtitle</th><th>CTA</th><th>Active</th><th>Move / Edit</th></tr>
          </thead>
          <tbody>
            @for (sec of sections(); track sec.id; let idx = $index) {
              <tr>
                <td><b>#{{ sec.displayOrder }}</b></td>
                <td><code>{{ sec.sectionKey }}</code></td>
                <td>
                  <strong>{{ sec.title }}</strong><br>
                  <small class="muted">{{ sec.subtitle || '—' }}</small>
                </td>
                <td>{{ sec.ctaLabel ? (sec.ctaLabel + ' → ' + sec.ctaRoute) : '—' }}</td>
                <td>
                  <button type="button" class="pill" style="border:0;cursor:pointer" [class.pill-green]="sec.active" [class.pill-gray]="!sec.active" (click)="toggleSection(sec)">
                    {{ sec.active ? 'Visible' : 'Hidden' }}
                  </button>
                </td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="idx === 0" (click)="moveSection(idx, -1)">▲</button>
                  <button type="button" class="btn btn-outline btn-sm" [disabled]="idx === sections().length - 1" (click)="moveSection(idx, 1)" style="margin-left:4px">▼</button>
                  <button type="button" class="btn btn-primary btn-sm" (click)="editSection.set(clone(sec))" style="margin-left:8px">Edit</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- 2. Hero Offer Slides -->
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <div>
          <h3>Hero Promotional Banners &amp; Posters (cms.hero_offer_slide)</h3>
          <small class="muted">Upload custom poster images or edit slide headlines, colors, mini-package cards, badges, and CTA links</small>
        </div>
        <button type="button" class="btn btn-coral btn-sm" (click)="openNewSlide()">+ Add Banner / Poster Slide</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr><th>Order</th><th>Poster Preview</th><th>Badges</th><th>Headline</th><th>Mode &amp; Theme</th><th>Active</th><th>Actions</th></tr>
          </thead>
          <tbody>
            @for (sl of slides(); track sl.id) {
              <tr>
                <td><b>{{ sl.displayOrder }}</b></td>
                <td>
                  @if (sl.imageUrl) {
                    <img [src]="mediaUrl(sl.imageUrl)" alt="Poster" style="width:92px;height:52px;object-fit:cover;border-radius:7px;border:1px solid var(--border)" />
                  } @else {
                    <span class="pill pill-gray">Gradient Card</span>
                  }
                </td>
                <td><small>{{ sl.badgePrimary }}</small><br><span class="pill pill-amber">{{ sl.badgeSecondary }}</span></td>
                <td><strong>{{ sl.title }}</strong><br><small class="muted">{{ sl.subtitle }}</small></td>
                <td>
                  <span class="pill pill-blue">{{ sl.posterMode || 'TEXT_GRADIENT' }}</span><br>
                  <code>{{ sl.themeClass }}</code>
                </td>
                <td><span class="pill" [class.pill-green]="sl.active" [class.pill-gray]="!sl.active">{{ sl.active ? 'Active' : 'Hidden' }}</span></td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="openEditSlide(sl)">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="deleteSlide(sl.id)">Delete</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Edit Section Modal -->
    @if (editSection()) {
      <div class="modal-backdrop" (click)="editSection.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3 style="margin-bottom:14px">Edit Section: {{ editSection()!.sectionKey }}</h3>
          <div class="form-grid">
            <div class="full-col"><label>Title</label><input [(ngModel)]="editSection()!.title" /></div>
            <div class="full-col"><label>Subtitle</label><textarea rows="2" [(ngModel)]="editSection()!.subtitle"></textarea></div>
            <div><label>CTA Label</label><input [(ngModel)]="editSection()!.ctaLabel" /></div>
            <div><label>CTA Route</label><input [(ngModel)]="editSection()!.ctaRoute" /></div>
            <div><label>CTA Query</label><input [(ngModel)]="editSection()!.ctaQuery" placeholder="category=WELLNESS" /></div>
            <div><label>Theme Variant</label>
              <select [(ngModel)]="editSection()!.themeVariant">
                <option value="white">white</option>
                <option value="tint">tint</option>
                <option value="infra">infra</option>
                <option value="dark">dark</option>
              </select>
            </div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editSection()!.displayOrder" /></div>
            <div style="display:flex;align-items:center;padding-top:18px">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editSection()!.active" /> Active</label>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editSection.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="saveSection()">Save Section</button>
          </div>
        </div>
      </div>
    }

    <!-- Edit Slide Modal -->
    @if (editSlide()) {
      <div class="modal-backdrop" (click)="editSlide.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3 style="margin-bottom:14px">{{ editSlide()!.id ? 'Edit Hero Banner / Poster Slide' : 'New Hero Banner / Poster Slide' }}</h3>
          <div class="form-grid">
            <div><label>Display Mode *</label>
              <select [(ngModel)]="editSlide()!.posterMode">
                @for (m of api.lookupList('HERO_POSTER_MODE'); track m.id) {
                  <option [value]="m.optionCode" [selected]="m.optionCode === editSlide()!.posterMode">{{ m.optionLabel }}</option>
                }
              </select>
            </div>
            <div><label>Gradient Theme (when Text / Overlay)</label>
              <select [(ngModel)]="editSlide()!.themeClass">
                <option value="slide-theme-0">slide-theme-0 (Navy/Teal)</option>
                <option value="slide-theme-1">slide-theme-1 (Indigo/Plum)</option>
                <option value="slide-theme-2">slide-theme-2 (Teal/Royal)</option>
              </select>
            </div>
            <div class="full-col" style="background:var(--surface-alt);border:1px solid var(--border);border-radius:9px;padding:12px">
              <label>Upload Custom Banner / Poster Image (JPG, PNG, WEBP)</label>
              <div style="display:flex;gap:12px;align-items:center;flex-wrap:wrap;margin-top:4px">
                <input type="file" accept="image/*" (change)="onPosterPicked($event)" style="width:auto;padding:5px" />
                @if (posterPreviewUrl() || editSlide()!.imageUrl) {
                  <img [src]="posterPreviewUrl() || mediaUrl(editSlide()!.imageUrl)" alt="Preview" style="height:64px;border-radius:8px;border:1px solid #CBD5E1" />
                }
                @if (editSlide()!.id && editSlide()!.imageUrl) {
                  <button type="button" class="btn btn-danger btn-sm" (click)="removePosterImage()">Remove Uploaded Poster</button>
                }
              </div>
              <div style="margin-top:8px">
                <label style="font-size:.74rem">Or External Image URL (optional)</label>
                <input [(ngModel)]="editSlide()!.imageUrl" placeholder="https://... or auto-populated on file upload" />
              </div>
            </div>
            <div class="full-col"><label>Headline *</label><input [(ngModel)]="editSlide()!.title" /></div>
            <div class="full-col"><label>Subtitle *</label><textarea rows="2" [(ngModel)]="editSlide()!.subtitle"></textarea></div>
            <div><label>Primary Badge</label><input [(ngModel)]="editSlide()!.badgePrimary" /></div>
            <div><label>Secondary Badge</label><input [(ngModel)]="editSlide()!.badgeSecondary" /></div>
            <div><label>Secondary Style</label>
              <select [(ngModel)]="editSlide()!.badgeSecondaryStyle">
                <option value="gold">gold</option>
                <option value="coral">coral</option>
              </select>
            </div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editSlide()!.displayOrder" /></div>
            <div><label>CTA Label</label><input [(ngModel)]="editSlide()!.ctaLabel" /></div>
            <div><label>CTA Route</label><input [(ngModel)]="editSlide()!.ctaRoute" /></div>
            <div><label>CTA Query</label><input [(ngModel)]="editSlide()!.ctaQuery" /></div>
            <div><label>Package Filter (optional)</label><input [(ngModel)]="editSlide()!.packageCategoryFilter" placeholder="AAROGYAM, COUPLE" /></div>
            <div class="full-col"><label>Chip Tags (pipe-separated)</label><input [(ngModel)]="editSlide()!.chipTags" /></div>
            <div class="full-col"><label>Trust Items (pipe-separated)</label><input [(ngModel)]="editSlide()!.trustItems" /></div>
            <div class="full-col" style="display:flex;gap:14px;align-items:center">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editSlide()!.showFeaturedPackages" /> Show Mini Packs</label>
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editSlide()!.active" /> Active</label>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editSlide.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="saveSlide()">Save Slide</button>
          </div>
        </div>
      </div>
    }
  `
})
export class CmsSectionsComponent implements OnInit {
  api = inject(AdminApiService);
  sections = signal<any[]>([]);
  slides = signal<any[]>([]);
  editSection = signal<any | null>(null);
  editSlide = signal<any | null>(null);
  pendingPosterFile: File | null = null;
  posterPreviewUrl = signal<string | null>(null);

  mediaUrl(url: string | null | undefined): string {
    return resolveApiUrl(url);
  }

  clone(obj: any) { return { ...obj }; }

  ngOnInit() { this.load(); }
  load() {
    this.api.homeSections().subscribe(r => this.sections.set(r));
    this.api.heroSlides().subscribe(r => this.slides.set(r));
  }

  toggleSection(sec: any) {
    this.api.saveHomeSection({ ...sec, active: !sec.active }).subscribe(() => this.load());
  }

  moveSection(idx: number, delta: number) {
    const arr = [...this.sections()];
    const swap = idx + delta;
    if (swap < 0 || swap >= arr.length) return;
    [arr[idx], arr[swap]] = [arr[swap], arr[idx]];
    const payload = arr.map((s, i) => ({ id: s.id, displayOrder: i + 1 }));
    this.api.reorderHomeSections(payload).subscribe(r => this.sections.set(r));
  }

  saveSection() {
    this.api.saveHomeSection(this.editSection()).subscribe(() => { this.editSection.set(null); this.load(); });
  }

  openNewSlide() {
    this.pendingPosterFile = null;
    this.posterPreviewUrl.set(null);
    this.editSlide.set({
      badgePrimary: '', badgeSecondary: '', badgeSecondaryStyle: 'gold', title: '', subtitle: '',
      themeClass: 'slide-theme-0', posterMode: 'TEXT_GRADIENT', imageUrl: '',
      ctaLabel: '', ctaRoute: '/packages', ctaQuery: '',
      chipTags: '', trustItems: '', showFeaturedPackages: false, packageCategoryFilter: '',
      displayOrder: this.slides().length + 1, active: true
    });
  }

  openEditSlide(sl: any) {
    this.pendingPosterFile = null;
    this.posterPreviewUrl.set(null);
    this.editSlide.set({ posterMode: 'TEXT_GRADIENT', ...sl });
  }

  onPosterPicked(ev: Event) {
    const f = (ev.target as HTMLInputElement).files?.[0] || null;
    this.pendingPosterFile = f;
    if (f) {
      const reader = new FileReader();
      reader.onload = () => this.posterPreviewUrl.set(String(reader.result || ''));
      reader.readAsDataURL(f);
      if (this.editSlide() && this.editSlide()!.posterMode === 'TEXT_GRADIENT') {
        this.editSlide()!.posterMode = 'IMAGE_OVERLAY';
      }
    }
  }

  removePosterImage() {
    const sl = this.editSlide();
    if (!sl?.id) return;
    this.api.deleteHeroSlideImage(sl.id).subscribe(updated => {
      this.pendingPosterFile = null;
      this.posterPreviewUrl.set(null);
      this.editSlide.set({ ...updated });
      this.load();
    });
  }

  saveSlide() {
    const file = this.pendingPosterFile;
    this.api.saveHeroSlide(this.editSlide()).subscribe(saved => {
      if (file && saved?.id) {
        this.api.uploadHeroSlideImage(saved.id, file).subscribe(() => {
          this.pendingPosterFile = null;
          this.posterPreviewUrl.set(null);
          this.editSlide.set(null);
          this.load();
        });
      } else {
        this.editSlide.set(null);
        this.load();
      }
    });
  }
  deleteSlide(id: number) { if (confirm('Delete this hero slide?')) this.api.deleteHeroSlide(id).subscribe(() => this.load()); }
}
