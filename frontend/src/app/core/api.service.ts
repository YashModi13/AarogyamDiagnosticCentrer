import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { REST_URLS } from './rest.url';

export interface LabTest {
  id: number;
  name: string;
  category: string;
  description: string;
  price: number;
  fastingRequired: boolean;
  reportTime: string;
  sampleType?: string;
  popular?: boolean;
  displayOrder?: number;
}

export interface HealthPackage {
  id: number;
  name: string;
  category: string;
  description: string;
  parametersCount: number;
  price: number;
  mrp: number;
  includes: string;
  fastingRequired: boolean;
  reportTime: string;
  popular?: boolean;
  idealFor?: string;
  offerBadge?: string;
  displayOrder?: number;
}

export interface PromoOffer {
  id: number;
  code: string;
  title: string;
  description: string;
  discountPercent: number;
  maxDiscount: number;
  minOrderAmount: number;
  badgeText: string;
  validUntil?: string;
  displayOrder?: number;
}

export interface NavLink {
  id: number;
  location: string;
  label: string;
  routePath: string;
  queryParams?: string | null;
  displayOrder: number;
}

export interface HomeSection {
  id: number;
  sectionKey: string;
  title: string;
  subtitle?: string | null;
  ctaLabel?: string | null;
  ctaRoute?: string | null;
  ctaQuery?: string | null;
  themeVariant?: string | null;
  displayOrder: number;
}

export interface HeroOfferSlide {
  id: number;
  badgePrimary?: string | null;
  badgeSecondary?: string | null;
  badgeSecondaryStyle?: string | null;
  title: string;
  subtitle: string;
  themeClass: string;
  ctaLabel?: string | null;
  ctaRoute?: string | null;
  ctaQuery?: string | null;
  chipTags?: string | null;
  trustItems?: string | null;
  showFeaturedPackages: boolean;
  packageCategoryFilter?: string | null;
  posterMode?: string | null;
  imageUrl?: string | null;
  hasUploadedImage?: boolean;
  displayOrder: number;
}

export interface TrustMetric {
  id: number;
  sectionGroup: string;
  metricValue: string;
  metricTitle: string;
  description?: string | null;
  icon?: string | null;
  displayOrder: number;
}

export interface WorkflowStep {
  id: number;
  stepLabel: string;
  title: string;
  description: string;
  icon: string;
  displayOrder: number;
}

export interface AdvantageItem {
  id: number;
  codeNumber: string;
  title: string;
  description: string;
  icon: string;
  displayOrder: number;
}

export interface FaqItem {
  id: number;
  question: string;
  answer: string;
  displayOrder: number;
}

export interface PartnerModel {
  id: number;
  badgeLabel: string;
  badgeStyle: string;
  title: string;
  description: string;
  highlights: string;
  displayOrder: number;
}

export interface ServiceableCity {
  id: number;
  cityName: string;
  pincode: string;
  regionName: string;
  earliestSlot: string;
  freeHomeCollection: boolean;
  displayOrder: number;
}

export interface CollectionSlot {
  id: number;
  slotValue: string;
  slotLabel: string;
  displayOrder: number;
}

export interface LookupOption {
  id: number;
  lookupGroup: string;
  optionCode: string;
  optionLabel: string;
  extraValue?: string | null;
  displayOrder: number;
}

export interface CustomerNotification {
  id: number;
  bookingId: number;
  phone: string;
  patientName: string;
  status: string;
  title: string;
  message: string;
  read: boolean;
  createdAt: string;
}

export interface SiteBootstrap {
  settings: Record<string, string>;
  headerLinks: NavLink[];
  footerQuickLinks: NavLink[];
  footerNetworkLinks: NavLink[];
  cities: ServiceableCity[];
  slots: CollectionSlot[];
  offers: PromoOffer[];
  lookups: Record<string, LookupOption[]>;
}

export interface HomePayload {
  sections: HomeSection[];
  heroSlides: HeroOfferSlide[];
  whyChooseMetrics: TrustMetric[];
  infraMetrics: TrustMetric[];
  ctaStats: TrustMetric[];
  workflowSteps: WorkflowStep[];
  advantages: AdvantageItem[];
  faqs: FaqItem[];
  offers: PromoOffer[];
  packages: HealthPackage[];
  tests: LabTest[];
  testCategories: string[];
  packageCategories: string[];
}

export interface SearchResponse {
  tests: LabTest[];
  packages: HealthPackage[];
}

export interface PincodeCheckResult {
  serviceable: boolean;
  pincode: string;
  city?: string;
  region?: string;
  freeHomeCollection?: boolean;
  earliestSlot?: string;
  message: string;
}

export interface OfferValidationResult {
  valid: boolean;
  code?: string;
  title?: string;
  discountPercent?: number;
  discountAmount?: number;
  finalAmount?: number;
  message: string;
}

export interface BookingRequest {
  patientName: string;
  phone: string;
  email?: string;
  address?: string;
  pincode?: string;
  itemType: 'TEST' | 'PACKAGE' | 'CART';
  itemId: number;
  preferredDate: string;
  timeSlot?: string;
  homeCollection: boolean;
  itemsSummary?: string;
  totalAmount?: number;
  discountAmount?: number;
  promoCode?: string;
  patientCount?: number;
  paymentMode?: string;
}

export interface BookingResponse {
  bookingId: number;
  status: string;
  preferredDate: string;
  timeSlot: string;
  phone?: string;
  notificationMessage?: string;
}

export interface BookingTracking {
  bookingId: number;
  patientName: string;
  phone: string;
  itemType: string;
  itemsSummary: string;
  preferredDate: string;
  timeSlot: string;
  homeCollection: boolean;
  pincode?: string;
  totalAmount?: number;
  discountAmount?: number;
  promoCode?: string;
  patientCount: number;
  paymentMode: string;
  status: string;
  createdAt: string;
}

export interface InquiryRequest {
  name: string;
  phone: string;
  email?: string;
  city?: string;
  inquiryType: 'CONTACT' | 'PARTNER' | 'CORPORATE' | 'CALLBACK';
  message?: string;
}

@Injectable({ providedIn: 'root' })
export class ApiService {
  private http = inject(HttpClient);

  siteBootstrap(): Observable<SiteBootstrap> {
    return this.http.get<SiteBootstrap>(REST_URLS.SITE_BOOTSTRAP);
  }

  siteHome(): Observable<HomePayload> {
    return this.http.get<HomePayload>(REST_URLS.SITE_HOME);
  }

  sitePartners(): Observable<{ models: PartnerModel[] }> {
    return this.http.get<{ models: PartnerModel[] }>(REST_URLS.SITE_PARTNERS);
  }

  tests(q = '', category = ''): Observable<LabTest[]> {
    let params = new HttpParams();
    if (q) params = params.set('q', q);
    if (category && category !== 'ALL') params = params.set('category', category);
    return this.http.get<LabTest[]>(REST_URLS.TESTS, { params });
  }

  testCategories(): Observable<string[]> {
    return this.http.get<string[]>(REST_URLS.TEST_CATEGORIES);
  }

  packages(category = '', q = ''): Observable<HealthPackage[]> {
    let params = new HttpParams();
    if (category && category !== 'ALL') params = params.set('category', category);
    if (q) params = params.set('q', q);
    return this.http.get<HealthPackage[]>(REST_URLS.PACKAGES, { params });
  }

  packageCategories(): Observable<string[]> {
    return this.http.get<string[]>(REST_URLS.PACKAGE_CATEGORIES);
  }

  offers(): Observable<PromoOffer[]> {
    return this.http.get<PromoOffer[]>(REST_URLS.OFFERS);
  }

  validateOffer(code: string, amount: number): Observable<OfferValidationResult> {
    const params = new HttpParams().set('code', code).set('amount', String(amount));
    return this.http.get<OfferValidationResult>(REST_URLS.OFFERS_VALIDATE, { params });
  }

  search(q: string): Observable<SearchResponse> {
    return this.http.get<SearchResponse>(REST_URLS.SEARCH, { params: new HttpParams().set('q', q) });
  }

  checkPincode(pincode: string): Observable<PincodeCheckResult> {
    return this.http.get<PincodeCheckResult>(`${REST_URLS.PINCODE}/${encodeURIComponent(pincode)}`);
  }

  book(b: BookingRequest): Observable<BookingResponse> {
    return this.http.post<BookingResponse>(REST_URLS.BOOKINGS, b);
  }

  trackBooking(bookingId: number, phone: string): Observable<BookingTracking> {
    const params = new HttpParams().set('bookingId', String(bookingId)).set('phone', phone);
    return this.http.get<BookingTracking>(REST_URLS.BOOKING_TRACK, { params });
  }

  uploadPrescription(formData: FormData): Observable<{ requestId: number; status: string; fileName: string }> {
    return this.http.post<{ requestId: number; status: string; fileName: string }>(REST_URLS.PRESCRIPTIONS, formData);
  }

  submitInquiry(req: InquiryRequest): Observable<{ inquiryId: number; status: string }> {
    return this.http.post<{ inquiryId: number; status: string }>(REST_URLS.INQUIRIES, req);
  }

  notifications(phone: string): Observable<{ unreadCount: number; notifications: CustomerNotification[] }> {
    return this.http.get<{ unreadCount: number; notifications: CustomerNotification[] }>(
      REST_URLS.NOTIFICATIONS,
      { params: new HttpParams().set('phone', phone) }
    );
  }

  markNotificationRead(id: number, phone?: string): Observable<CustomerNotification> {
    let params = new HttpParams();
    if (phone) params = params.set('phone', phone);
    return this.http.patch<CustomerNotification>(`${REST_URLS.NOTIFICATIONS}/${id}/read`, {}, { params });
  }

  markAllNotificationsRead(phone: string): Observable<{ updated: boolean }> {
    return this.http.post<{ updated: boolean }>(REST_URLS.NOTIFICATIONS_READ_ALL, {}, { params: new HttpParams().set('phone', phone) });
  }
}
