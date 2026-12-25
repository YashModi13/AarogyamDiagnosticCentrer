import { Component, OnInit, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { AdminApiService } from '../core/admin-api.service';

@Component({
  selector: 'app-cms-content',
  imports: [FormsModule],
  template: `
    <div class="page-head">
      <div>
        <h2>CMS Content Tables (Metrics, Steps, Advantages, FAQs, Partners, Cities, Slots)</h2>
        <p class="muted">Full CRUD over every content table in the cms PostgreSQL schema</p>
      </div>
    </div>

    <div class="tabs-bar">
      @for (t of tabs; track t.key) {
        <button type="button" [class.active]="tab() === t.key" (click)="tab.set(t.key)">{{ t.label }}</button>
      }
    </div>

    <!-- 1. METRICS -->
    @if (tab() === 'METRICS') {
      <div class="card">
        <div class="subhead"><h3>Trust &amp; Infrastructure Metrics (cms.trust_metric)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newMetric()">+ Add Metric</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Group</th><th>Value</th><th>Title</th><th>Icon</th><th>Active</th><th>Actions</th></tr></thead><tbody>
          @for (m of metrics(); track m.id) {
            <tr><td>{{ m.displayOrder }}</td><td><span class="pill pill-blue">{{ m.sectionGroup }}</span></td><td><b>{{ m.metricValue }}</b></td><td>{{ m.metricTitle }}</td><td>{{ m.icon || '—' }}</td><td>{{ m.active ? 'Yes' : 'No' }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editMetric.set(clone(m))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delMetric(m.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- 2. STEPS -->
    @if (tab() === 'STEPS') {
      <div class="card">
        <div class="subhead"><h3>How It Works Steps (cms.workflow_step)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newStep()">+ Add Step</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Label</th><th>Title</th><th>Description</th><th>Icon</th><th>Actions</th></tr></thead><tbody>
          @for (s of steps(); track s.id) {
            <tr><td>{{ s.displayOrder }}</td><td><b>{{ s.stepLabel }}</b></td><td>{{ s.title }}</td><td>{{ s.description }}</td><td>{{ s.icon }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editStep.set(clone(s))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delStep(s.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- 3. ADVANTAGES -->
    @if (tab() === 'ADVANTAGES') {
      <div class="card">
        <div class="subhead"><h3>Aarogyam Advantages (cms.advantage_item)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newAdv()">+ Add Advantage</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Code</th><th>Title</th><th>Description</th><th>Icon</th><th>Actions</th></tr></thead><tbody>
          @for (a of advantages(); track a.id) {
            <tr><td>{{ a.displayOrder }}</td><td><b>{{ a.codeNumber }}</b></td><td>{{ a.title }}</td><td>{{ a.description }}</td><td>{{ a.icon }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editAdv.set(clone(a))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delAdv(a.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- 4. FAQS -->
    @if (tab() === 'FAQS') {
      <div class="card">
        <div class="subhead"><h3>Frequently Asked Questions (cms.faq_item)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newFaq()">+ Add FAQ</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Question</th><th>Answer</th><th>Actions</th></tr></thead><tbody>
          @for (f of faqs(); track f.id) {
            <tr><td>{{ f.displayOrder }}</td><td><b>{{ f.question }}</b></td><td style="max-width:340px">{{ f.answer }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editFaq.set(clone(f))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delFaq(f.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- 5. PARTNER MODELS -->
    @if (tab() === 'PARTNERS') {
      <div class="card">
        <div class="subhead"><h3>Partner Models (cms.partner_model)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newPartner()">+ Add Model</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Badge</th><th>Title</th><th>Highlights</th><th>Actions</th></tr></thead><tbody>
          @for (p of partnerModels(); track p.id) {
            <tr><td>{{ p.displayOrder }}</td><td>{{ p.badgeLabel }}</td><td><b>{{ p.title }}</b></td><td>{{ p.highlights }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editPartner.set(clone(p))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delPartner(p.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- 6. CITIES & SLOTS -->
    @if (tab() === 'CITIES_SLOTS') {
      <div class="card" style="margin-bottom:18px">
        <div class="subhead"><h3>Serviceable Cities (cms.serviceable_city)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newCity()">+ Add City</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>City</th><th>Pincode</th><th>Region</th><th>Earliest Slot</th><th>Actions</th></tr></thead><tbody>
          @for (c of cities(); track c.id) {
            <tr><td>{{ c.displayOrder }}</td><td><b>{{ c.cityName }}</b></td><td><code>{{ c.pincode }}</code></td><td>{{ c.regionName }}</td><td>{{ c.earliestSlot }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editCity.set(clone(c))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delCity(c.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>

      <div class="card">
        <div class="subhead"><h3>Collection Time Slots (cms.collection_slot)</h3><button type="button" class="btn btn-coral btn-sm" (click)="newSlot()">+ Add Slot</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Order</th><th>Value</th><th>Display Label</th><th>Active</th><th>Actions</th></tr></thead><tbody>
          @for (sl of slots(); track sl.id) {
            <tr><td>{{ sl.displayOrder }}</td><td><code>{{ sl.slotValue }}</code></td><td><b>{{ sl.slotLabel }}</b></td><td>{{ sl.active ? 'Yes' : 'No' }}</td>
            <td><button type="button" class="btn btn-outline btn-sm" (click)="editSlot.set(clone(sl))">Edit</button> <button type="button" class="btn btn-danger btn-sm" (click)="delSlot(sl.id)">Del</button></td></tr>
          }
        </tbody></table></div>
      </div>
    }

    <!-- Modals -->
    @if (editMetric()) {
      <div class="modal-backdrop" (click)="editMetric.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit Trust Metric</h3><div class="form-grid" style="margin-top:12px">
          <div><label>Group</label><select [(ngModel)]="editMetric()!.sectionGroup"><option value="WHY_CHOOSE">WHY_CHOOSE</option><option value="INFRASTRUCTURE">INFRASTRUCTURE</option><option value="CTA_BANNER">CTA_BANNER</option></select></div>
          <div><label>Value</label><input [(ngModel)]="editMetric()!.metricValue" /></div>
          <div class="full-col"><label>Title</label><input [(ngModel)]="editMetric()!.metricTitle" /></div>
          <div><label>Icon</label><input [(ngModel)]="editMetric()!.icon" /></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editMetric()!.displayOrder" /></div>
          <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editMetric()!.description"></textarea></div>
          <div><label style="display:flex;gap:6px"><input type="checkbox" [(ngModel)]="editMetric()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editMetric.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveMetric()">Save</button></div>
      </div></div>
    }

    @if (editStep()) {
      <div class="modal-backdrop" (click)="editStep.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit Workflow Step</h3><div class="form-grid" style="margin-top:12px">
          <div><label>Step Label</label><input [(ngModel)]="editStep()!.stepLabel" /></div>
          <div><label>Icon</label><input [(ngModel)]="editStep()!.icon" /></div>
          <div class="full-col"><label>Title</label><input [(ngModel)]="editStep()!.title" /></div>
          <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editStep()!.description"></textarea></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editStep()!.displayOrder" /></div>
          <div><label style="display:flex;gap:6px;padding-top:20px"><input type="checkbox" [(ngModel)]="editStep()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editStep.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveStep()">Save</button></div>
      </div></div>
    }

    @if (editAdv()) {
      <div class="modal-backdrop" (click)="editAdv.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit Advantage</h3><div class="form-grid" style="margin-top:12px">
          <div><label>Code (01..06)</label><input [(ngModel)]="editAdv()!.codeNumber" /></div>
          <div><label>Icon</label><input [(ngModel)]="editAdv()!.icon" /></div>
          <div class="full-col"><label>Title</label><input [(ngModel)]="editAdv()!.title" /></div>
          <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editAdv()!.description"></textarea></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editAdv()!.displayOrder" /></div>
          <div><label style="display:flex;gap:6px;padding-top:20px"><input type="checkbox" [(ngModel)]="editAdv()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editAdv.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveAdv()">Save</button></div>
      </div></div>
    }

    @if (editFaq()) {
      <div class="modal-backdrop" (click)="editFaq.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit FAQ</h3><div class="form-grid" style="margin-top:12px">
          <div class="full-col"><label>Question</label><input [(ngModel)]="editFaq()!.question" /></div>
          <div class="full-col"><label>Answer</label><textarea rows="3" [(ngModel)]="editFaq()!.answer"></textarea></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editFaq()!.displayOrder" /></div>
          <div><label style="display:flex;gap:6px;padding-top:20px"><input type="checkbox" [(ngModel)]="editFaq()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editFaq.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveFaq()">Save</button></div>
      </div></div>
    }

    @if (editPartner()) {
      <div class="modal-backdrop" (click)="editPartner.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit Partner Model</h3><div class="form-grid" style="margin-top:12px">
          <div><label>Badge Label</label><input [(ngModel)]="editPartner()!.badgeLabel" /></div>
          <div><label>Badge Style</label><select [(ngModel)]="editPartner()!.badgeStyle"><option value="badge-indigo">badge-indigo</option><option value="badge-coral">badge-coral</option><option value="badge-teal">badge-teal</option></select></div>
          <div class="full-col"><label>Title</label><input [(ngModel)]="editPartner()!.title" /></div>
          <div class="full-col"><label>Description</label><textarea rows="2" [(ngModel)]="editPartner()!.description"></textarea></div>
          <div class="full-col"><label>Highlights (pipe-separated)</label><input [(ngModel)]="editPartner()!.highlights" /></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editPartner()!.displayOrder" /></div>
          <div><label style="display:flex;gap:6px;padding-top:20px"><input type="checkbox" [(ngModel)]="editPartner()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editPartner.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="savePartner()">Save</button></div>
      </div></div>
    }

    @if (editCity()) {
      <div class="modal-backdrop" (click)="editCity.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit City</h3><div class="form-grid" style="margin-top:12px">
          <div><label>City Name</label><input [(ngModel)]="editCity()!.cityName" /></div>
          <div><label>Pincode</label><input [(ngModel)]="editCity()!.pincode" /></div>
          <div><label>Region</label><input [(ngModel)]="editCity()!.regionName" /></div>
          <div><label>Earliest Slot</label><input [(ngModel)]="editCity()!.earliestSlot" /></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editCity()!.displayOrder" /></div>
          <div style="display:flex;gap:12px;padding-top:20px">
            <label style="display:flex;gap:6px"><input type="checkbox" [(ngModel)]="editCity()!.freeHomeCollection" /> Free Home</label>
            <label style="display:flex;gap:6px"><input type="checkbox" [(ngModel)]="editCity()!.active" /> Active</label>
          </div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editCity.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveCity()">Save</button></div>
      </div></div>
    }

    @if (editSlot()) {
      <div class="modal-backdrop" (click)="editSlot.set(null)"><div class="modal-box" (click)="$event.stopPropagation()">
        <h3>Edit Collection Slot</h3><div class="form-grid" style="margin-top:12px">
          <div><label>Slot Value</label><input [(ngModel)]="editSlot()!.slotValue" placeholder="06:00 AM - 08:00 AM" /></div>
          <div><label>Slot Label</label><input [(ngModel)]="editSlot()!.slotLabel" /></div>
          <div><label>Order</label><input type="number" [(ngModel)]="editSlot()!.displayOrder" /></div>
          <div><label style="display:flex;gap:6px;padding-top:20px"><input type="checkbox" [(ngModel)]="editSlot()!.active" /> Active</label></div>
        </div><div style="display:flex;justify-content:flex-end;gap:8px;margin-top:14px"><button type="button" class="btn btn-outline" (click)="editSlot.set(null)">Cancel</button><button type="button" class="btn btn-primary" (click)="saveSlot()">Save</button></div>
      </div></div>
    }
  `,
  styles: [`
    .tabs-bar { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
    .tabs-bar button { border: 1px solid var(--border); background: var(--surface); color: var(--text); padding: 7px 14px; border-radius: 999px; font-weight: 600; font-size: 0.84rem; cursor: pointer; }
    .tabs-bar button.active { background: var(--indigo); color: #fff; border-color: var(--indigo); }
    .subhead { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; gap: 10px; }
  `]
})
export class CmsContentComponent implements OnInit {
  private api = inject(AdminApiService);
  tab = signal('METRICS');
  tabs = [
    { key: 'METRICS', label: 'Trust & Infra Metrics' },
    { key: 'STEPS', label: 'How It Works Steps' },
    { key: 'ADVANTAGES', label: 'Advantages' },
    { key: 'FAQS', label: 'FAQs' },
    { key: 'PARTNERS', label: 'Partner Models' },
    { key: 'CITIES_SLOTS', label: 'Cities & Time Slots' }
  ];

  metrics = signal<any[]>([]);
  steps = signal<any[]>([]);
  advantages = signal<any[]>([]);
  faqs = signal<any[]>([]);
  partnerModels = signal<any[]>([]);
  cities = signal<any[]>([]);
  slots = signal<any[]>([]);

  editMetric = signal<any | null>(null);
  editStep = signal<any | null>(null);
  editAdv = signal<any | null>(null);
  editFaq = signal<any | null>(null);
  editPartner = signal<any | null>(null);
  editCity = signal<any | null>(null);
  editSlot = signal<any | null>(null);

  clone(obj: any) { return { ...obj }; }

  ngOnInit() { this.load(); }
  load() {
    this.api.metrics().subscribe(r => this.metrics.set(r));
    this.api.steps().subscribe(r => this.steps.set(r));
    this.api.advantages().subscribe(r => this.advantages.set(r));
    this.api.faqs().subscribe(r => this.faqs.set(r));
    this.api.partnerModels().subscribe(r => this.partnerModels.set(r));
    this.api.cities().subscribe(r => this.cities.set(r));
    this.api.slots().subscribe(r => this.slots.set(r));
  }

  newMetric() { this.editMetric.set({ sectionGroup: 'WHY_CHOOSE', metricValue: '', metricTitle: '', description: '', icon: '', displayOrder: 1, active: true }); }
  saveMetric() { this.api.saveMetric(this.editMetric()).subscribe(() => { this.editMetric.set(null); this.load(); }); }
  delMetric(id: number) { if (confirm('Delete metric?')) this.api.deleteMetric(id).subscribe(() => this.load()); }

  newStep() { this.editStep.set({ stepLabel: 'STEP', title: '', description: '', icon: '🧪', displayOrder: 1, active: true }); }
  saveStep() { this.api.saveStep(this.editStep()).subscribe(() => { this.editStep.set(null); this.load(); }); }
  delStep(id: number) { if (confirm('Delete step?')) this.api.deleteStep(id).subscribe(() => this.load()); }

  newAdv() { this.editAdv.set({ codeNumber: '07', title: '', description: '', icon: '✨', displayOrder: 1, active: true }); }
  saveAdv() { this.api.saveAdvantage(this.editAdv()).subscribe(() => { this.editAdv.set(null); this.load(); }); }
  delAdv(id: number) { if (confirm('Delete advantage?')) this.api.deleteAdvantage(id).subscribe(() => this.load()); }

  newFaq() { this.editFaq.set({ question: '', answer: '', displayOrder: 1, active: true }); }
  saveFaq() { this.api.saveFaq(this.editFaq()).subscribe(() => { this.editFaq.set(null); this.load(); }); }
  delFaq(id: number) { if (confirm('Delete FAQ?')) this.api.deleteFaq(id).subscribe(() => this.load()); }

  newPartner() { this.editPartner.set({ badgeLabel: 'Model 04', badgeStyle: 'badge-indigo', title: '', description: '', highlights: '', displayOrder: 1, active: true }); }
  savePartner() { this.api.savePartnerModel(this.editPartner()).subscribe(() => { this.editPartner.set(null); this.load(); }); }
  delPartner(id: number) { if (confirm('Delete partner model?')) this.api.deletePartnerModel(id).subscribe(() => this.load()); }

  newCity() { this.editCity.set({ cityName: '', pincode: '', regionName: '', earliestSlot: 'Tomorrow, 6:00 AM - 8:00 AM', freeHomeCollection: true, displayOrder: 1, active: true }); }
  saveCity() { this.api.saveCity(this.editCity()).subscribe(() => { this.editCity.set(null); this.load(); }); }
  delCity(id: number) { if (confirm('Delete city?')) this.api.deleteCity(id).subscribe(() => this.load()); }

  newSlot() { this.editSlot.set({ slotValue: '', slotLabel: '', displayOrder: 1, active: true }); }
  saveSlot() { this.api.saveSlot(this.editSlot()).subscribe(() => { this.editSlot.set(null); this.load(); }); }
  delSlot(id: number) { if (confirm('Delete slot?')) this.api.deleteSlot(id).subscribe(() => this.load()); }
}
