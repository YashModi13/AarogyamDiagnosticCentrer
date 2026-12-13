import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';

@Component({
  selector: 'app-cms-settings',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h2>Site Settings &amp; Navigation Links (cms schema)</h2>
        <p class="muted">Edit brand text, contact details, central lab address, and header/footer links</p>
      </div>
    </div>

    <!-- Site Settings -->
    <div class="card" style="margin-bottom:22px">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Global Site Settings (cms.site_setting)</h3>
        <div style="display:flex;align-items:center;gap:10px">
          @if (savedMsg()) { <span class="pill pill-green">{{ savedMsg() }}</span> }
          <button type="button" class="btn btn-primary btn-sm" (click)="saveAllSettings()">Save All Settings</button>
        </div>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Setting Key</th><th style="min-width:380px">Value</th><th>Description</th></tr></thead>
          <tbody>
            @for (s of settings(); track s.settingKey) {
              <tr>
                <td><code>{{ s.settingKey }}</code></td>
                <td><input [(ngModel)]="s.settingValue" /></td>
                <td class="muted">{{ s.description }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    <!-- Navigation Links -->
    <div class="card">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:12px">
        <h3>Header &amp; Footer Navigation Links (cms.nav_link)</h3>
        <button type="button" class="btn btn-coral btn-sm" (click)="openNewLink()">+ Add Nav Link</button>
      </div>
      <div class="table-wrap">
        <table class="data-table">
          <thead><tr><th>Order</th><th>Location</th><th>Label</th><th>Route &amp; Query</th><th>Active</th><th>Actions</th></tr></thead>
          <tbody>
            @for (n of navLinks(); track n.id) {
              <tr>
                <td><b>{{ n.displayOrder }}</b></td>
                <td><span class="pill pill-blue">{{ n.location }}</span></td>
                <td><strong>{{ n.label }}</strong></td>
                <td><code>{{ n.routePath }}</code> {{ n.queryParams ? '?' + n.queryParams : '' }}</td>
                <td><span class="pill" [class.pill-green]="n.active" [class.pill-gray]="!n.active">{{ n.active ? 'Active' : 'Hidden' }}</span></td>
                <td style="white-space:nowrap">
                  <button type="button" class="btn btn-outline btn-sm" (click)="editLink.set(clone(n))">Edit</button>
                  <button type="button" class="btn btn-danger btn-sm" style="margin-left:6px" (click)="deleteLink(n.id)">Delete</button>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    </div>

    @if (editLink()) {
      <div class="modal-backdrop" (click)="editLink.set(null)">
        <div class="modal-box" (click)="$event.stopPropagation()">
          <h3 style="margin-bottom:14px">{{ editLink()!.id ? 'Edit Navigation Link' : 'New Navigation Link' }}</h3>
          <div class="form-grid">
            <div><label>Location</label>
              <select [(ngModel)]="editLink()!.location">
                <option value="HEADER">HEADER</option>
                <option value="FOOTER_QUICK">FOOTER_QUICK</option>
                <option value="FOOTER_NETWORK">FOOTER_NETWORK</option>
              </select>
            </div>
            <div><label>Label *</label><input [(ngModel)]="editLink()!.label" /></div>
            <div><label>Route Path *</label><input [(ngModel)]="editLink()!.routePath" placeholder="/packages" /></div>
            <div><label>Query Params</label><input [(ngModel)]="editLink()!.queryParams" placeholder="category=COUPLE" /></div>
            <div><label>Display Order</label><input type="number" [(ngModel)]="editLink()!.displayOrder" /></div>
            <div style="display:flex;align-items:center;padding-top:18px">
              <label style="display:flex;gap:6px;margin:0"><input type="checkbox" [(ngModel)]="editLink()!.active" /> Active</label>
            </div>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:16px">
            <button type="button" class="btn btn-outline" (click)="editLink.set(null)">Cancel</button>
            <button type="button" class="btn btn-primary" (click)="saveLink()">Save Link</button>
          </div>
        </div>
      </div>
    }
  `
})
export class CmsSettingsComponent implements OnInit {
  private api = inject(AdminApiService);
  settings = signal<any[]>([]);
  navLinks = signal<any[]>([]);
  editLink = signal<any | null>(null);
  savedMsg = signal('');

  clone(obj: any) { return { ...obj }; }

  ngOnInit() { this.load(); }
  load() {
    this.api.settings().subscribe(r => this.settings.set(r));
    this.api.navLinks().subscribe(r => this.navLinks.set(r));
  }

  saveAllSettings() {
    this.api.saveSettings(this.settings()).subscribe(r => {
      this.settings.set(r);
      this.savedMsg.set('Saved!');
      setTimeout(() => this.savedMsg.set(''), 2500);
    });
  }

  openNewLink() {
    this.editLink.set({ location: 'HEADER', label: '', routePath: '/', queryParams: '', displayOrder: 1, active: true });
  }
  saveLink() { this.api.saveNavLink(this.editLink()).subscribe(() => { this.editLink.set(null); this.load(); }); }
  deleteLink(id: number) { if (confirm('Delete nav link?')) this.api.deleteNavLink(id).subscribe(() => this.load()); }
}
