import { Routes } from '@angular/router';
import { staffAuthGuard, staffLoginGuard, staffRoleGuard } from './staff/core/staff.guard';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./pages/home.component').then(m => m.HomeComponent) },
  { path: 'packages', loadComponent: () => import('./pages/packages.component').then(m => m.PackagesComponent) },
  { path: 'tests', loadComponent: () => import('./pages/tests.component').then(m => m.TestsComponent) },
  { path: 'book', loadComponent: () => import('./pages/book.component').then(m => m.BookComponent) },
  { path: 'reports', loadComponent: () => import('./pages/reports.component').then(m => m.ReportsComponent) },
  { path: 'partners', loadComponent: () => import('./pages/partners.component').then(m => m.PartnersComponent) },
  { path: 'contact', loadComponent: () => import('./pages/contact.component').then(m => m.ContactComponent) },

  { path: 'staff/login', canActivate: [staffLoginGuard], loadComponent: () => import('./staff/pages/staff-login.component').then(m => m.StaffLoginComponent) },
  {
    path: 'staff',
    canActivate: [staffAuthGuard],
    canActivateChild: [staffAuthGuard],
    loadComponent: () => import('./staff/staff-shell.component').then(m => m.StaffShellComponent),
    children: [
      { path: '', canActivate: [staffRoleGuard], data: { page: 'OVERVIEW' }, loadComponent: () => import('./staff/pages/overview.component').then(m => m.OverviewComponent) },
      { path: 'bookings', canActivate: [staffRoleGuard], data: { page: 'BOOKINGS' }, loadComponent: () => import('./staff/pages/bookings.component').then(m => m.BookingsComponent) },
      { path: 'messages', canActivate: [staffRoleGuard], data: { page: 'MESSAGES' }, loadComponent: () => import('./staff/pages/customer-messages.component').then(m => m.CustomerMessagesComponent) },
      { path: 'prescriptions', canActivate: [staffRoleGuard], data: { page: 'PRESCRIPTIONS' }, loadComponent: () => import('./staff/pages/prescriptions.component').then(m => m.PrescriptionsComponent) },
      { path: 'inquiries', canActivate: [staffRoleGuard], data: { page: 'INQUIRIES' }, loadComponent: () => import('./staff/pages/inquiries.component').then(m => m.InquiriesComponent) },
      { path: 'packages', canActivate: [staffRoleGuard], data: { page: 'PACKAGES' }, loadComponent: () => import('./staff/pages/packages-admin.component').then(m => m.PackagesAdminComponent) },
      { path: 'tests', canActivate: [staffRoleGuard], data: { page: 'TESTS' }, loadComponent: () => import('./staff/pages/tests-admin.component').then(m => m.TestsAdminComponent) },
      { path: 'categories', canActivate: [staffRoleGuard], data: { page: 'CATEGORIES' }, loadComponent: () => import('./staff/pages/categories-admin.component').then(m => m.CategoriesAdminComponent) },
      { path: 'offers', canActivate: [staffRoleGuard], data: { page: 'OFFERS' }, loadComponent: () => import('./staff/pages/offers-admin.component').then(m => m.OffersAdminComponent) },
      { path: 'cms/sections', canActivate: [staffRoleGuard], data: { page: 'CMS_SECTIONS' }, loadComponent: () => import('./staff/pages/cms-sections.component').then(m => m.CmsSectionsComponent) },
      { path: 'cms/settings', canActivate: [staffRoleGuard], data: { page: 'CMS_SETTINGS' }, loadComponent: () => import('./staff/pages/cms-settings.component').then(m => m.CmsSettingsComponent) },
      { path: 'cms/content', canActivate: [staffRoleGuard], data: { page: 'CMS_CONTENT' }, loadComponent: () => import('./staff/pages/cms-content.component').then(m => m.CmsContentComponent) },
      { path: 'users', canActivate: [staffRoleGuard], data: { page: 'USERS' }, loadComponent: () => import('./staff/pages/users-admin.component').then(m => m.UsersAdminComponent) },
      { path: 'audit-logs', canActivate: [staffRoleGuard], data: { page: 'AUDIT_LOGS' }, loadComponent: () => import('./staff/pages/audit-logs.component').then(m => m.AuditLogsComponent) },
      { path: 'database', canActivate: [staffRoleGuard], data: { page: 'DB_BACKUP' }, loadComponent: () => import('./staff/pages/database-backup.component').then(m => m.DatabaseBackupComponent) },
      { path: 'profile', canActivate: [staffAuthGuard], loadComponent: () => import('./staff/pages/staff-profile.component').then(m => m.StaffProfileComponent) },
      { path: '**', redirectTo: '' }
    ]
  },

  { path: '**', redirectTo: '' }
];
