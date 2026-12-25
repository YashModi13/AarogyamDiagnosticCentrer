import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient, HttpHeaders, HttpParams, HttpResponse } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { ADMIN_REST_URLS, REST_URLS, WS_URLS } from '../../core/rest.url';
import { ADMIN_CONSTANTS } from '../../core/constant';

export type StaffRole = 'SUPER_ADMIN' | 'ADMIN' | 'PHLEBOTOMIST' | 'LAB_TECHNICIAN' | 'PATHOLOGIST';

export interface UiTheme {
  themeCode: string;
  themeName: string;
  description?: string;
  mode: 'LIGHT' | 'DARK' | string;
  sidebarBg: string;
  sidebarText: string;
  sidebarMuted: string;
  sidebarActiveBg: string;
  sidebarActiveText: string;
  primaryColor: string;
  primaryMidColor: string;
  accentColor: string;
  accentHoverColor: string;
  bgColor: string;
  surfaceColor: string;
  topbarBg: string;
  borderColor: string;
  textColor: string;
  mutedColor: string;
  tableHeadBg: string;
  tableHoverBg: string;
  inputBg: string;
  displayOrder?: number;
}

export interface StaffNotification {
  id: number;
  category: string;
  severity: string;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  read: boolean;
  createdAt: string;
}

export interface AdminUserSession {
  userId: number;
  token: string;
  tokenType?: string;
  expiresInSeconds?: number;
  expiresAt?: string;
  username: string;
  fullName: string;
  phone?: string;
  jobTitle?: string;
  bio?: string;
  avatarColor?: string;
  preferredTheme?: string;
  lastLoginAt?: string;
  twoFactorEnabled?: boolean;
  globalTwoFactorEnabled?: boolean;
  activeTheme?: UiTheme;
  role: StaffRole;
  roleTitle?: string;
  workScope?: string;
  allowedPages?: string[];
  allowedActions?: string[];
}

export interface LookupOption {
  id: number;
  lookupGroup: string;
  optionCode: string;
  optionLabel: string;
  extraValue?: string | null;
  displayOrder: number;
}

export interface PagedResult<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
  hasMore: boolean;
  summary?: Record<string, any>;
}

@Injectable({ providedIn: 'root' })
export class AdminApiService {
  private http = inject(HttpClient);

  session = signal<AdminUserSession | null>(this.loadSession());
  lookups = signal<Record<string, LookupOption[]>>({});
  availableThemes = signal<UiTheme[]>([]);
  activeTheme = signal<UiTheme | null>(this.loadSession()?.activeTheme || null);
  staffUnreadCount = signal<number>(0);
  recentStaffNotifications = signal<StaffNotification[]>([]);
  wsConnected = signal<boolean>(false);
  liveToast = signal<StaffNotification | null>(null);

  private ws: WebSocket | null = null;
  private wsPingTimer: any;
  private wsReconnectTimer: any;
  private wsReconnectAttempt = 0;
  private wsManuallyClosed = false;
  private toastTimer: any;

  role = computed(() => (this.session()?.role || '').toUpperCase());
  isSuperAdmin = computed(() => this.role() === 'SUPER_ADMIN');
  isAdminOrSuper = computed(() => this.role() === 'SUPER_ADMIN' || this.role() === 'ADMIN');

  hasRole(...roles: string[]): boolean {
    return roles.includes(this.role());
  }

  hasPage(pageKey: string): boolean {
    const pages = this.session()?.allowedPages;
    if (pages && pages.length > 0) return pages.includes(pageKey);
    return this.role() === 'SUPER_ADMIN';
  }

  hasAction(actionKey: string): boolean {
    const actions = this.session()?.allowedActions;
    if (actions && actions.length > 0) return actions.includes(actionKey);
    return this.role() === 'SUPER_ADMIN';
  }

  lookupList(group: string): LookupOption[] {
    return this.lookups()[group] || [];
  }

  lookupLabel(group: string, code: string): string {
    return this.lookupList(group).find(o => o.optionCode === code)?.optionLabel || code;
  }

  lookupExtra(group: string, code: string): string {
    return this.lookupList(group).find(o => o.optionCode === code)?.extraValue || '';
  }

  buildCustomerAlertMessage(b: any): string {
    if (b.message) return b.message;
    if (b.latestAlertMessage && b.latestAlertStatus === b.status) return b.latestAlertMessage;
    const tpl = this.lookupExtra('BOOKING_STATUS', b.status) ||
      'Booking #{bookingId} update for {patientName}: Status is {status}.';
    return tpl
      .replace('{bookingId}', String(b.bookingId ?? b.id))
      .replace('{patientName}', b.patientName || '')
      .replace('{items}', b.itemsSummary || '')
      .replace('{date}', b.preferredDate || '')
      .replace('{slot}', b.timeSlot || '')
      .replace('{phone}', '')
      .replace('{status}', this.lookupLabel('BOOKING_STATUS', b.status));
  }

  whatsappCustomerUrl(b: any): string {
    const phone = ADMIN_CONSTANTS.COUNTRY_CODE + String(b.phone || '').replace(/\D/g, '');
    const msg = encodeURIComponent(this.buildCustomerAlertMessage(b));
    return `${ADMIN_CONSTANTS.WHATSAPP_BASE}${phone}?text=${msg}`;
  }

  smsCustomerUrl(b: any): string {
    const phone = '+' + ADMIN_CONSTANTS.COUNTRY_CODE + String(b.phone || '').replace(/\D/g, '');
    const msg = encodeURIComponent(this.buildCustomerAlertMessage(b));
    return `sms:${phone}?body=${msg}`;
  }

  private headers(): HttpHeaders {
    const token = this.session()?.token || '';
    return token
      ? new HttpHeaders({ Authorization: `Bearer ${token}` })
      : new HttpHeaders();
  }

  private get<T>(url: string, params?: HttpParams): Observable<T> {
    return this.http.get<T>(url, { headers: this.headers(), params });
  }
  private post<T>(url: string, body: unknown): Observable<T> {
    return this.http.post<T>(url, body, { headers: this.headers() });
  }
  private put<T>(url: string, body: unknown): Observable<T> {
    return this.http.put<T>(url, body, { headers: this.headers() });
  }
  private patch<T>(url: string, body: unknown): Observable<T> {
    return this.http.patch<T>(url, body, { headers: this.headers() });
  }
  private del<T>(url: string): Observable<T> {
    return this.http.delete<T>(url, { headers: this.headers() });
  }

  login(username: string, password: string): Observable<any> {
    return this.http.post<any>(ADMIN_REST_URLS.AUTH_LOGIN, { username, password }).pipe(
      tap(res => {
        if (res?.requiresOtp || !res?.token) return;
        this.applyLoginSession(res);
      })
    );
  }

  verifyOtp(challengeId: string, otp: string): Observable<AdminUserSession> {
    return this.http.post<AdminUserSession>(ADMIN_REST_URLS.AUTH_VERIFY_OTP, { challengeId, otp }).pipe(
      tap(res => this.applyLoginSession(res))
    );
  }

  resendOtp(challengeId: string, channel?: string): Observable<any> {
    return this.http.post<any>(ADMIN_REST_URLS.AUTH_RESEND_OTP, { challengeId, channel });
  }

  private applyLoginSession(res: AdminUserSession) {
    this.persistSession(res);
    if (res.activeTheme) this.activeTheme.set(res.activeTheme);
    this.loadLookups();
    this.loadThemes();
    this.refreshStaffNotifications();
  }

  private persistSession(res: AdminUserSession) {
    this.session.set(res);
    try {
      localStorage.setItem(ADMIN_CONSTANTS.STORAGE_KEYS.TOKEN, res.token);
      localStorage.setItem(ADMIN_CONSTANTS.STORAGE_KEYS.USER, JSON.stringify(res));
    } catch {}
  }

  logout() {
    const token = this.session()?.token;
    if (token) {
      this.http.post(ADMIN_REST_URLS.AUTH_LOGOUT, {}, { headers: this.headers() }).subscribe({ error: () => {} });
    }
    this.clearLocalSession();
  }

  clearLocalSession() {
    this.disconnectNotificationSocket();
    this.session.set(null);
    this.activeTheme.set(null);
    this.staffUnreadCount.set(0);
    this.recentStaffNotifications.set([]);
    this.liveToast.set(null);
    try {
      localStorage.removeItem(ADMIN_CONSTANTS.STORAGE_KEYS.TOKEN);
      localStorage.removeItem(ADMIN_CONSTANTS.STORAGE_KEYS.USER);
    } catch {}
  }

  connectNotificationSocket() {
    if (typeof WebSocket === 'undefined') return;
    const token = this.session()?.token;
    if (!token) return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    this.wsManuallyClosed = false;
    const url = `${WS_URLS.STAFF_NOTIFICATIONS()}?token=${encodeURIComponent(token)}`;
    try {
      const sock = new WebSocket(url);
      this.ws = sock;

      sock.onopen = () => {
        this.wsConnected.set(true);
        this.wsReconnectAttempt = 0;
        if (this.wsPingTimer) clearInterval(this.wsPingTimer);
        this.wsPingTimer = setInterval(() => {
          if (sock.readyState === WebSocket.OPEN) sock.send('PING');
        }, ADMIN_CONSTANTS.TIMING.WS_PING_MS);
      };

      sock.onmessage = evt => {
        try {
          const msg = JSON.parse(evt.data);
          if (msg?.type === 'NOTIFICATION' && msg.notification) {
            const incoming: StaffNotification = msg.notification;
            const list = this.recentStaffNotifications();
            if (!list.some(item => item.id === incoming.id)) {
              this.recentStaffNotifications.set(
                [incoming, ...list].slice(0, ADMIN_CONSTANTS.LIMITS.MAX_RECENT_NOTIFICATIONS)
              );
            }
            if (typeof msg.unreadCount === 'number') {
              this.staffUnreadCount.set(msg.unreadCount);
            }
            this.showLiveToast(incoming);
          } else if (msg?.type === 'UNREAD_COUNT' && typeof msg.unreadCount === 'number') {
            this.staffUnreadCount.set(msg.unreadCount);
            if (msg.unreadCount === 0) {
              this.recentStaffNotifications.set(this.recentStaffNotifications().map(n => ({ ...n, read: true })));
            }
          }
        } catch {}
      };

      sock.onclose = () => {
        this.wsConnected.set(false);
        this.ws = null;
        if (this.wsPingTimer) { clearInterval(this.wsPingTimer); this.wsPingTimer = null; }
        if (!this.wsManuallyClosed && this.session()?.token) {
          this.scheduleWsReconnect();
        }
      };

      sock.onerror = () => {
        try { sock.close(); } catch {}
      };
    } catch {
      this.wsConnected.set(false);
      this.scheduleWsReconnect();
    }
  }

  disconnectNotificationSocket() {
    this.wsManuallyClosed = true;
    this.wsConnected.set(false);
    if (this.wsReconnectTimer) { clearTimeout(this.wsReconnectTimer); this.wsReconnectTimer = null; }
    if (this.wsPingTimer) { clearInterval(this.wsPingTimer); this.wsPingTimer = null; }
    if (this.toastTimer) { clearTimeout(this.toastTimer); this.toastTimer = null; }
    if (this.ws) {
      try { this.ws.close(); } catch {}
      this.ws = null;
    }
  }

  dismissLiveToast() {
    if (this.toastTimer) { clearTimeout(this.toastTimer); this.toastTimer = null; }
    this.liveToast.set(null);
  }

  private showLiveToast(n: StaffNotification) {
    this.liveToast.set(n);
    if (this.toastTimer) clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => {
      this.liveToast.set(null);
    }, ADMIN_CONSTANTS.TIMING.LIVE_TOAST_MS);
  }

  private scheduleWsReconnect() {
    if (this.wsReconnectTimer) clearTimeout(this.wsReconnectTimer);
    const delay = Math.min(
      ADMIN_CONSTANTS.TIMING.WS_RECONNECT_BASE_MS * Math.pow(2, this.wsReconnectAttempt),
      ADMIN_CONSTANTS.TIMING.WS_RECONNECT_MAX_MS
    );
    this.wsReconnectAttempt++;
    this.wsReconnectTimer = setTimeout(() => {
      if (this.session()?.token && !this.wsManuallyClosed) {
        this.connectNotificationSocket();
      }
    }, delay);
  }

  verifySession(onExpired?: () => void) {
    if (!this.session()?.token) { onExpired?.(); return; }
    this.get<Partial<AdminUserSession>>(ADMIN_REST_URLS.AUTH_ME).subscribe({
      next: me => {
        const cur = this.session();
        if (cur && me) {
          if (Object.keys(this.lookups()).length === 0) this.loadLookups();
          if (this.availableThemes().length === 0) this.loadThemes();
          const merged: AdminUserSession = { ...cur, ...me };
          this.persistSession(merged);
          if (merged.activeTheme) this.activeTheme.set(merged.activeTheme);
          this.refreshStaffNotifications();
        }
      },
      error: () => { this.logout(); onExpired?.(); }
    });
  }

  loadThemes() {
    this.get<UiTheme[]>(ADMIN_REST_URLS.THEMES).subscribe({
      next: list => {
        this.availableThemes.set(list || []);
        const code = this.session()?.preferredTheme;
        if (code && !this.activeTheme()) {
          const match = list.find(t => t.themeCode === code);
          if (match) this.activeTheme.set(match);
        }
      },
      error: () => {}
    });
  }

  selectTheme(themeCode: string): Observable<{ preferredTheme: string; activeTheme: UiTheme }> {
    return this.put<{ preferredTheme: string; activeTheme: UiTheme }>(ADMIN_REST_URLS.PROFILE_THEME, { themeCode }).pipe(
      tap(res => {
        this.activeTheme.set(res.activeTheme);
        const cur = this.session();
        if (cur) {
          this.persistSession({ ...cur, preferredTheme: res.preferredTheme, activeTheme: res.activeTheme });
        }
      })
    );
  }

  getProfile(): Observable<any> { return this.get(ADMIN_REST_URLS.PROFILE); }
  updateProfile(body: any): Observable<any> {
    return this.put<any>(ADMIN_REST_URLS.PROFILE, body).pipe(
      tap(res => {
        if (res?.activeTheme) this.activeTheme.set(res.activeTheme);
        const cur = this.session();
        if (cur) {
          this.persistSession({
            ...cur,
            fullName: res.fullName ?? cur.fullName,
            phone: res.phone ?? cur.phone,
            jobTitle: res.jobTitle ?? cur.jobTitle,
            bio: res.bio ?? cur.bio,
            avatarColor: res.avatarColor ?? cur.avatarColor,
            preferredTheme: res.preferredTheme ?? cur.preferredTheme,
            activeTheme: res.activeTheme ?? cur.activeTheme
          });
        }
      })
    );
  }

  changePassword(currentPassword: string, newPassword: string): Observable<any> {
    return this.post<any>(ADMIN_REST_URLS.AUTH_CHANGE_PASSWORD, { currentPassword, newPassword }).pipe(
      tap(res => {
        const cur = this.session();
        if (cur && res?.token) {
          this.persistSession({ ...cur, token: res.token, expiresAt: res.expiresAt || cur.expiresAt });
        }
      })
    );
  }

  myActivityPage(limit: number, offset: number): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.get(ADMIN_REST_URLS.PROFILE_ACTIVITY, params);
  }

  refreshStaffNotifications() {
    if (!this.session()?.token) return;
    this.get<{ unreadCount: number; items: StaffNotification[] }>(ADMIN_REST_URLS.STAFF_NOTIFICATIONS).subscribe({
      next: res => {
        this.staffUnreadCount.set(res.unreadCount || 0);
        this.recentStaffNotifications.set(res.items || []);
      },
      error: () => {}
    });
  }

  staffNotificationsPage(limit: number, offset: number, unreadOnly = false): Observable<any> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('unreadOnly', String(unreadOnly));
    return this.get(ADMIN_REST_URLS.STAFF_NOTIFICATIONS, params);
  }

  markStaffNotificationRead(id: number): Observable<StaffNotification> {
    return this.patch<StaffNotification>(`${ADMIN_REST_URLS.STAFF_NOTIFICATIONS}/${id}/read`, {}).pipe(
      tap(() => this.refreshStaffNotifications())
    );
  }

  markAllStaffNotificationsRead(): Observable<any> {
    return this.post(`${ADMIN_REST_URLS.STAFF_NOTIFICATIONS}/read-all`, {}).pipe(
      tap(() => this.refreshStaffNotifications())
    );
  }

  deleteStaffNotification(id: number): Observable<any> {
    return this.del(`${ADMIN_REST_URLS.STAFF_NOTIFICATIONS}/${id}`).pipe(
      tap(() => this.refreshStaffNotifications())
    );
  }

  loadLookups() {
    this.get<Record<string, LookupOption[]>>(ADMIN_REST_URLS.LOOKUPS).subscribe({
      next: res => this.lookups.set(res || {}),
      error: () => {}
    });
  }

  overview(period = 'ALL', visitType = 'ALL'): Observable<any> {
    const params = new HttpParams().set('period', period).set('visitType', visitType);
    return this.get(ADMIN_REST_URLS.OVERVIEW, params);
  }

  staffOptions(): Observable<any[]> { return this.get(ADMIN_REST_URLS.STAFF_OPTIONS); }
  users(role = 'ALL', status = 'ALL'): Observable<any[]> {
    const params = new HttpParams().set('role', role).set('status', status);
    return this.get(ADMIN_REST_URLS.USERS, params);
  }
  usersPage(limit: number, offset: number, role = 'ALL', status = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('role', role).set('status', status);
    return this.get(ADMIN_REST_URLS.USERS, params);
  }
  createUser(u: any): Observable<any> { return this.post(ADMIN_REST_URLS.USERS, u); }
  updateUser(id: number, u: any): Observable<any> { return this.put(`${ADMIN_REST_URLS.USERS}/${id}`, u); }
  setUserActive(id: number, active: boolean): Observable<any> { return this.patch(`${ADMIN_REST_URLS.USERS}/${id}/active`, { active }); }
  setUserTwoFactor(id: number, twoFactorEnabled: boolean): Observable<any> {
    return this.patch(`${ADMIN_REST_URLS.USERS}/${id}/two-factor`, { twoFactorEnabled });
  }
  rolePermissions(): Observable<any[]> { return this.get(ADMIN_REST_URLS.ROLE_PERMISSIONS); }
  updateRolePermission(roleCode: string, body: any): Observable<any> {
    return this.put(`${ADMIN_REST_URLS.ROLE_PERMISSIONS}/${roleCode}`, body);
  }
  activityLogs(role = 'ALL', entityType = 'ALL'): Observable<any[]> {
    const params = new HttpParams().set('role', role).set('entityType', entityType);
    return this.get(ADMIN_REST_URLS.ACTIVITY_LOGS, params);
  }
  activityLogsPage(limit: number, offset: number, role = 'ALL', entityType = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('role', role).set('entityType', entityType);
    return this.get(ADMIN_REST_URLS.ACTIVITY_LOGS, params);
  }

  databaseSummary(): Observable<any> {
    return this.get(ADMIN_REST_URLS.DATABASE_SUMMARY);
  }
  databaseHistoryPage(limit: number, offset: number, type = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('type', type);
    return this.get(ADMIN_REST_URLS.DATABASE_HISTORY, params);
  }
  exportDatabase(
    schemas?: string[],
    format = 'SQL',
    sqlOptions?: {
      includeDrop?: boolean;
      includeCreate?: boolean;
      includeDelete?: boolean;
      includeInsert?: boolean;
      includeIndexes?: boolean;
      includeForeignKeys?: boolean;
      includeSequences?: boolean;
      includeTransaction?: boolean;
    }
  ): Observable<HttpResponse<Blob>> {
    let params = new HttpParams().set('format', format);
    if (schemas && schemas.length > 0) params = params.set('schemas', schemas.join(','));
    if (sqlOptions) {
      Object.entries(sqlOptions).forEach(([k, v]) => {
        if (v !== undefined) params = params.set(k, String(v));
      });
    }
    return this.http.get(ADMIN_REST_URLS.DATABASE_EXPORT, {
      headers: this.headers(),
      params,
      responseType: 'blob',
      observe: 'response'
    });
  }
  previewDatabaseImport(file: File): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post(ADMIN_REST_URLS.DATABASE_PREVIEW, fd, { headers: this.headers() });
  }
  importDatabase(file: File, mode: 'REPLACE' | 'MERGE', schemas?: string[]): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    fd.append('mode', mode);
    if (schemas && schemas.length > 0) fd.append('schemas', schemas.join(','));
    return this.http.post(ADMIN_REST_URLS.DATABASE_IMPORT, fd, { headers: this.headers() });
  }
  restartBackend(): Observable<any> {
    return this.post(ADMIN_REST_URLS.DATABASE_RESTART, {});
  }
  keepAlive(): Observable<any> {
    return this.http.get(REST_URLS.TEST_KEEP_ALIVE);
  }

  bookings(): Observable<any[]> { return this.get(ADMIN_REST_URLS.BOOKINGS); }
  bookingsPage(limit: number, offset: number, status = 'ALL', messageFilter = 'ALL', q = ''): Observable<PagedResult<any>> {
    let params = new HttpParams().set('limit', limit).set('offset', offset).set('status', status).set('messageFilter', messageFilter);
    if (q.trim()) params = params.set('q', q.trim());
    return this.get(ADMIN_REST_URLS.BOOKINGS, params);
  }
  assignBooking(id: number, body: { phlebotomistId?: number; technicianId?: number; pathologistId?: number }): Observable<any> {
    return this.patch(`${ADMIN_REST_URLS.BOOKINGS}/${id}/assign`, body);
  }
  updateBookingStatus(id: number, status: string, notes?: string): Observable<any> {
    return this.patch(`${ADMIN_REST_URLS.BOOKINGS}/${id}/status`, { status, notes });
  }
  deleteBooking(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.BOOKINGS}/${id}`); }
  markBookingMessageSent(id: number, channel: 'WHATSAPP' | 'SMS', sent = true): Observable<any> {
    return this.post(`${ADMIN_REST_URLS.BOOKINGS}/${id}/message-sent`, { channel, sent });
  }
  retryBookingAutoSend(id: number): Observable<any> {
    return this.post(`${ADMIN_REST_URLS.BOOKINGS}/${id}/auto-retry`, {});
  }
  customerNotifications(): Observable<any[]> { return this.get(ADMIN_REST_URLS.NOTIFICATIONS); }
  customerNotificationsPage(limit: number, offset: number, channel = 'ALL', q = ''): Observable<PagedResult<any>> {
    let params = new HttpParams().set('limit', limit).set('offset', offset).set('channel', channel);
    if (q.trim()) params = params.set('q', q.trim());
    return this.get(ADMIN_REST_URLS.NOTIFICATIONS, params);
  }
  markNotificationChannelSent(id: number, channel: 'WHATSAPP' | 'SMS', sent = true): Observable<any> {
    return this.post(`${ADMIN_REST_URLS.NOTIFICATIONS}/${id}/channel-sent`, { channel, sent });
  }
  retryNotificationAutoSend(id: number): Observable<any> {
    return this.post(`${ADMIN_REST_URLS.NOTIFICATIONS}/${id}/auto-retry`, {});
  }
  messageLogsPage(filters: {
    limit: number;
    offset: number;
    channel?: string;
    status?: string;
    category?: string;
    fromDate?: string;
    toDate?: string;
    q?: string;
  }): Observable<PagedResult<any>> {
    let params = new HttpParams().set('limit', filters.limit).set('offset', filters.offset);
    if (filters.channel && filters.channel !== 'ALL') params = params.set('channel', filters.channel);
    if (filters.status && filters.status !== 'ALL') params = params.set('status', filters.status);
    if (filters.category && filters.category !== 'ALL') params = params.set('category', filters.category);
    if (filters.fromDate?.trim()) params = params.set('fromDate', filters.fromDate.trim());
    if (filters.toDate?.trim()) params = params.set('toDate', filters.toDate.trim());
    if (filters.q?.trim()) params = params.set('q', filters.q.trim());
    return this.get(ADMIN_REST_URLS.MESSAGE_LOGS, params);
  }
  messageLogQuota(): Observable<Record<string, any>> {
    return this.get(ADMIN_REST_URLS.MESSAGE_LOG_QUOTA);
  }
  messageTemplates(): Observable<any[]> {
    return this.get(ADMIN_REST_URLS.MESSAGE_TEMPLATES);
  }
  updateMessageTemplate(id: number, body: { name?: string; description?: string; subject?: string; bodyTemplate: string; active?: boolean }): Observable<any> {
    return this.put(`${ADMIN_REST_URLS.MESSAGE_TEMPLATES}/${id}`, body);
  }
  previewMessageTemplate(id: number, draft?: { subject?: string; bodyTemplate?: string }): Observable<{ channel: string; subject: string; body: string }> {
    return this.post(`${ADMIN_REST_URLS.MESSAGE_TEMPLATES}/${id}/preview`, draft || {});
  }
  getMessagingConfig(): Observable<any> { return this.get(ADMIN_REST_URLS.MESSAGING_CONFIG); }
  saveMessagingConfig(cfg: any): Observable<any> { return this.put(ADMIN_REST_URLS.MESSAGING_CONFIG, cfg); }
  testMessagingConfig(phone: string, email?: string, message?: string): Observable<any> {
    return this.post(ADMIN_REST_URLS.MESSAGING_CONFIG_TEST, { phone, email, message });
  }

  prescriptions(): Observable<any[]> { return this.get(ADMIN_REST_URLS.PRESCRIPTIONS); }
  prescriptionsPage(limit: number, offset: number): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.get(ADMIN_REST_URLS.PRESCRIPTIONS, params);
  }
  prescriptionFileUrl(id: number): string {
    return `${ADMIN_REST_URLS.PRESCRIPTIONS}/${id}/file?token=${encodeURIComponent(this.session()?.token || '')}`;
  }
  updatePrescriptionStatus(id: number, status: string, notes?: string): Observable<any> {
    return this.patch(`${ADMIN_REST_URLS.PRESCRIPTIONS}/${id}/status`, { status, notes });
  }
  deletePrescription(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.PRESCRIPTIONS}/${id}`); }

  inquiries(): Observable<any[]> { return this.get(ADMIN_REST_URLS.INQUIRIES); }
  inquiriesPage(limit: number, offset: number): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.get(ADMIN_REST_URLS.INQUIRIES, params);
  }
  updateInquiryStatus(id: number, status: string): Observable<any> { return this.patch(`${ADMIN_REST_URLS.INQUIRIES}/${id}/status`, { status }); }
  deleteInquiry(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.INQUIRIES}/${id}`); }

  packages(): Observable<any[]> { return this.get(ADMIN_REST_URLS.PACKAGES); }
  packagesPage(limit: number, offset: number, category = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('category', category);
    return this.get(ADMIN_REST_URLS.PACKAGES, params);
  }
  savePackage(p: any): Observable<any> { return p.id ? this.put(`${ADMIN_REST_URLS.PACKAGES}/${p.id}`, p) : this.post(ADMIN_REST_URLS.PACKAGES, p); }
  deletePackage(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.PACKAGES}/${id}`); }

  tests(): Observable<any[]> { return this.get(ADMIN_REST_URLS.TESTS); }
  testsPage(limit: number, offset: number, category = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('category', category);
    return this.get(ADMIN_REST_URLS.TESTS, params);
  }
  saveTest(t: any): Observable<any> { return t.id ? this.put(`${ADMIN_REST_URLS.TESTS}/${t.id}`, t) : this.post(ADMIN_REST_URLS.TESTS, t); }
  deleteTest(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.TESTS}/${id}`); }

  categories(type = 'ALL'): Observable<any[]> {
    const params = new HttpParams().set('type', type);
    return this.get(ADMIN_REST_URLS.CATEGORIES, params);
  }
  categoriesPage(limit: number, offset: number, type = 'ALL'): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset).set('type', type);
    return this.get(ADMIN_REST_URLS.CATEGORIES, params);
  }
  saveCategory(c: any): Observable<any> {
    return c.id ? this.put(`${ADMIN_REST_URLS.CATEGORIES}/${c.id}`, c) : this.post(ADMIN_REST_URLS.CATEGORIES, c);
  }
  deleteCategory(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CATEGORIES}/${id}`); }

  offers(): Observable<any[]> { return this.get(ADMIN_REST_URLS.OFFERS); }
  offersPage(limit: number, offset: number): Observable<PagedResult<any>> {
    const params = new HttpParams().set('limit', limit).set('offset', offset);
    return this.get(ADMIN_REST_URLS.OFFERS, params);
  }
  saveOffer(o: any): Observable<any> { return o.id ? this.put(`${ADMIN_REST_URLS.OFFERS}/${o.id}`, o) : this.post(ADMIN_REST_URLS.OFFERS, o); }
  deleteOffer(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.OFFERS}/${id}`); }

  settings(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_SETTINGS); }
  saveSettings(items: any[]): Observable<any[]> { return this.put(ADMIN_REST_URLS.CMS_SETTINGS, items); }

  navLinks(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_NAV_LINKS); }
  saveNavLink(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_NAV_LINKS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_NAV_LINKS, item); }
  deleteNavLink(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_NAV_LINKS}/${id}`); }

  homeSections(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_HOME_SECTIONS); }
  saveHomeSection(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_HOME_SECTIONS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_HOME_SECTIONS, item); }
  reorderHomeSections(orderList: { id: number; displayOrder: number }[]): Observable<any[]> {
    return this.post(ADMIN_REST_URLS.CMS_HOME_SECTIONS_REORDER, orderList);
  }

  heroSlides(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_HERO_SLIDES); }
  saveHeroSlide(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_HERO_SLIDES}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_HERO_SLIDES, item); }
  deleteHeroSlide(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_HERO_SLIDES}/${id}`); }
  uploadHeroSlideImage(id: number, file: File): Observable<any> {
    const fd = new FormData();
    fd.append('file', file);
    return this.http.post(`${ADMIN_REST_URLS.CMS_HERO_SLIDES}/${id}/image`, fd, { headers: this.headers() });
  }
  deleteHeroSlideImage(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_HERO_SLIDES}/${id}/image`); }

  metrics(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_METRICS); }
  saveMetric(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_METRICS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_METRICS, item); }
  deleteMetric(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_METRICS}/${id}`); }

  steps(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_WORKFLOW_STEPS); }
  saveStep(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_WORKFLOW_STEPS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_WORKFLOW_STEPS, item); }
  deleteStep(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_WORKFLOW_STEPS}/${id}`); }

  advantages(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_ADVANTAGES); }
  saveAdvantage(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_ADVANTAGES}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_ADVANTAGES, item); }
  deleteAdvantage(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_ADVANTAGES}/${id}`); }

  faqs(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_FAQS); }
  saveFaq(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_FAQS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_FAQS, item); }
  deleteFaq(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_FAQS}/${id}`); }

  partnerModels(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_PARTNER_MODELS); }
  savePartnerModel(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_PARTNER_MODELS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_PARTNER_MODELS, item); }
  deletePartnerModel(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_PARTNER_MODELS}/${id}`); }

  cities(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_CITIES); }
  saveCity(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_CITIES}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_CITIES, item); }
  deleteCity(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_CITIES}/${id}`); }

  slots(): Observable<any[]> { return this.get(ADMIN_REST_URLS.CMS_SLOTS); }
  saveSlot(item: any): Observable<any> { return item.id ? this.put(`${ADMIN_REST_URLS.CMS_SLOTS}/${item.id}`, item) : this.post(ADMIN_REST_URLS.CMS_SLOTS, item); }
  deleteSlot(id: number): Observable<any> { return this.del(`${ADMIN_REST_URLS.CMS_SLOTS}/${id}`); }

  remainingSessionMs(): number | null {
    const exp = this.session()?.expiresAt;
    if (!exp) return null;
    const ms = Date.parse(exp) - Date.now();
    return Number.isFinite(ms) ? ms : null;
  }

  private isExpired(s: AdminUserSession | null): boolean {
    if (!s?.expiresAt) return false;
    const expMs = Date.parse(s.expiresAt);
    return Number.isFinite(expMs) && Date.now() >= expMs;
  }

  private loadSession(): AdminUserSession | null {
    try {
      const raw = localStorage.getItem(ADMIN_CONSTANTS.STORAGE_KEYS.USER);
      if (!raw) return null;
      const parsed: AdminUserSession = JSON.parse(raw);
      if (this.isExpired(parsed)) {
        localStorage.removeItem(ADMIN_CONSTANTS.STORAGE_KEYS.TOKEN);
        localStorage.removeItem(ADMIN_CONSTANTS.STORAGE_KEYS.USER);
        return null;
      }
      return parsed;
    } catch { return null; }
  }
}
