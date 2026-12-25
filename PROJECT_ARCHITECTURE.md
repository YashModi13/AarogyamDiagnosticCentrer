# Aarogyam Diagnostic Centre — System Architecture & Reference

> Living documentation for the full-stack **Aarogyam Diagnostic Centre** platform.
> Per [AGENTS.md](AGENTS.md), update this file whenever code, APIs, routes, schemas, security rules, or configuration values are added, modified, or removed.

---

## 1. Tech Stack & Overview

| Layer | Technology |
|---|---|
| **Frontend** | Angular 19 (standalone components, signals, lazy routes, Vite/esbuild) |
| **Backend** | Java 21, Spring Boot 3.4.1 (Web, Data JPA, Validation, WebSocket, Mail, Scheduling) |
| **Database** | PostgreSQL (Local PG 17 / Neon Cloud PG 18) with Liquibase migrations |
| **Realtime** | Native authenticated WebSocket (`/ws/staff-notifications`) |
| **Hosting** | Frontend on Vercel · Backend on Render (Docker) · DB on Neon |

```mermaid
flowchart LR
  Browser["Angular 19 App<br/>(Public / + Staff /staff)"]
  REST["Spring Boot 3.4 API<br/>(Security Filters + Interceptor)"]
  WS["WebSocket Handler<br/>(/ws/staff-notifications)"]
  DB["PostgreSQL<br/>(cms, catalog, orders, admin, public)"]
  KA["KeepAliveScheduler<br/>(every 10 min in DNS mode)"]

  Browser -->|"HTTPS REST + Bearer JWT"| REST
  Browser <-->|"WSS Real-time Alerts"| WS
  REST --> DB
  WS --> DB
  KA -->|"GET /api/test/keep-alive"| REST
```

---

## 2. Environment Switching (Local vs DNS/Production)

- **Backend** ([application.properties](backend/src/main/resources/application.properties) → [AppProperties.java](backend/src/main/java/com/aarogyam/web/AppProperties.java) → [DataSourceConfig.java](backend/src/main/java/com/aarogyam/web/DataSourceConfig.java)):
  - `app.is-local=${APP_IS_LOCAL:true}`
  - `true` → `app.local.*` (`jdbc:postgresql://localhost:5432/aarogyam`, user `aarogyam_user`, port `8081`, local Angular CORS)
  - `false` → `app.dns.*` (Neon Cloud PostgreSQL with tuned HikariCP pool, Vercel CORS, HSTS, Render `PORT`)
  - All CORS origins read through `AppProperties.effectiveCorsOrigins()` (no hardcoded origins in Java).
- **Frontend** ([constant.ts](frontend/src/app/core/constant.ts) → [rest.url.ts](frontend/src/app/core/rest.url.ts)):
  - `API_ENV.isLocal` switches `API_BASE_URL` between `LOCAL_BASE_URL` (`http://localhost:8081`) and `DNS_BASE_URL` (`https://aarogyam-backend-qfht.onrender.com`).
  - `resolveApiUrl(...)` and `resolveWsUrl(...)` build all HTTP & WebSocket URLs centrally in `rest.url.ts`.

---

## 3. Repository Structure

```text
AarogyamDiagnosticCentrer/
├── AGENTS.md                         # Mandatory project rules (config, constants, URLs, docs sync)
├── PROJECT_ARCHITECTURE.md           # This living system documentation
├── README.md                         # Quick start guide
├── start.bat / stop.bat              # Windows local launcher & stopper (ports 8081 & 4200)
├── backend/
│   ├── Dockerfile                    # Multi-stage Maven + Temurin 21 JRE image
│   ├── pom.xml                       # Spring Boot 3.4.1, JPA, Validation, WebSocket, Liquibase, PostgreSQL
│   └── src/main/
│       ├── java/com/aarogyam/
│       │   ├── AarogyamApplication.java  # Entry point + graceful in-process context restart hook
│       │   ├── model/                # 32 JPA entities
│       │   ├── repo/                 # 32 Spring Data JPA repositories
│       │   └── web/                  # Controllers, services, security filters/interceptors, DB backup engine, WS
│       └── resources/
│           ├── application.properties
│           └── db/changelog/         # Liquibase master YAML + 001–030 SQL migrations
└── frontend/
    ├── proxy.conf.json               # Local dev proxy (/api -> http://localhost:8081)
    └── src/
        ├── styles.css                # Global styles + CSS variables + dark/theme overrides under .admin-shell
        └── app/
            ├── app.component.ts      # Public shell + <app-global-loader /> + Cart & Customer Notification drawers
            ├── app.config.ts         # Router + HttpClient interceptors (loading + 401 session expiry)
            ├── app.routes.ts         # Public & /staff lazy routes + RBAC guards
            ├── core/                 # constant.ts, rest.url.ts, API/cart/currency/site/notification/loading services
            ├── pages/                # 7 public pages
            └── staff/                # Staff portal shell, guards, paginator, admin API service, 16 staff pages
```

---

## 4. Database Schemas & Liquibase Migrations

PostgreSQL is organized into **4 application schemas** (`cms`, `catalog`, `orders`, `admin`) plus **`public`** (Liquibase tracking tables `databasechangelog` and `databasechangeloglock`).

### Migrations (`backend/src/main/resources/db/changelog/`)

| File | Purpose |
|---|---|
| `001-schemas.sql` | Creates `cms`, `catalog`, `orders` schemas; cleans legacy public tables |
| `002-cms-tables.sql` | `site_setting`, `nav_link`, `home_section`, `hero_offer_slide`, `trust_metric`, `workflow_step`, `advantage_item`, `faq_item`, `partner_model`, `serviceable_city`, `collection_slot` |
| `003-catalog-tables.sql` | `lab_test`, `health_package`, `promo_offer` |
| `004-orders-tables.sql` | `booking`, `prescription_request`, `inquiry` |
| `005-seed-cms-data.sql` | Initial CMS content seed |
| `006-seed-catalog-data.sql` | Initial packages, tests, and offers seed |
| `007-admin-tables.sql` | Creates `admin` schema, `admin_user`, seeds default `SUPER_ADMIN` |
| `008-patan-location.sql` | Updates default centre location to Patan |
| `009-full-address-contact.sql` | Updates full address & contact settings |
| `010-staff-rbac-audit.sql` | Alters `admin_user` & `booking` for staff assignments, creates `admin.activity_log`, seeds demo staff roles |
| `011-notifications-and-db-config.sql` | Creates `cms.pincode_zone`, `cms.lookup_option`, `orders.customer_notification` |
| `012-message-tracking.sql` | Adds WhatsApp/SMS tracking columns on `booking` and `customer_notification` |
| `013-business-auto-messaging.sql` | Messaging gateway config (`admin.messaging_config`) & delivery fields |
| `014-catalog-categories.sql` | Creates `catalog.catalog_category` and seeds package/test categories |
| `015-role-access-control.sql` | Creates `admin.role_permission` and seeds RBAC matrix for 5 roles |
| `016-hero-poster-image.sql` | Adds poster mode & `BYTEA` image columns to `cms.hero_offer_slide` |
| `017-session-token-version.sql` | Adds `token_version` to `admin.admin_user` for instant session invalidation |
| `018-db-backup-permission.sql` | Adds `DB_BACKUP` page + `EXPORT_DATABASE`, `IMPORT_DATABASE` actions to `SUPER_ADMIN` |
| `019-db-backup-history.sql` | Creates `admin.db_backup_history` (excluded from export/import/truncate so history persists) |
| `020-backend-restart-permission.sql` | Adds `RESTART_BACKEND` action to `SUPER_ADMIN` |
| `021-performance-indexes.sql` | Adds **49 targeted PostgreSQL indexes** (composite, functional `UPPER`/`LOWER`, partial) across all 4 schemas |
| `022-themes-profile-notifications-security.sql` | Creates `admin.ui_theme` (6 seeded themes incl. Dark Obsidian), adds profile & lockout columns on `admin_user`, creates `admin.staff_notification` + welcome seeds |
| `023-zero-trust-sessions.sql` | Creates `admin.user_session` for DB-backed session tracking, UA/IP binding, and instant revocation |
| `024-staff-two-factor-otp.sql` | Adds `two_factor_enabled` flag on `admin.admin_user` and creates `admin.login_otp_challenge` table for DB-backed Email OTP 2FA |
| `025-message-dispatch-log.sql` | Creates `admin.message_dispatch_log` (permanent audit trail of all outgoing Email, SMS & WhatsApp messages with indexes) and seeds `BREVO_WHATSAPP` / `BREVO_SMS` lookup options |
| `026-otp-challenge-channel.sql` | Adds `channel` (`EMAIL` / `SMS` / `WHATSAPP`) column on `admin.login_otp_challenge` for multi-channel 2FA OTP delivery |
| `027-message-templates.sql` | Creates `admin.message_template` (DB-backed HTML/text templates for Email, SMS & WhatsApp triggers), seeds 6 polished templates, and grants `MANAGE_TEMPLATES` to `SUPER_ADMIN` |
| `028-email-template-logo.sql` | Upgrades all 4 HTML email templates with `{{logoHtml}}` (uses `app.mail.logo-url` image when set, or a Gmail-safe bordered **AAROGYAM** badge by default) |
| `029-default-sms-booking-templates.sql` | Seeds default DB templates for booking status & report-ready updates across SMS, WhatsApp & Email (`BOOKING_ALERT_SMS`, `BOOKING_ALERT_WHATSAPP`, `REPORT_READY_SMS`, `REPORT_READY_WHATSAPP`, `REPORT_READY_EMAIL`) |
| `030-keep-free-brevo-providers.sql` | Hides paid/unused gateway options (`META_CLOUD_API`, `FAST2SMS`, `CUSTOM_WEBHOOK`), keeping only **Brevo** (Email/SMS/WhatsApp via shared `BREVO_API_KEY`) and free **Android SIM Gateway** visible in Gateway Setup |

### JPA Entities (32)
- **`cms`:** `AdvantageItem`, `CollectionSlot`, `FaqItem`, `HeroOfferSlide`, `HomeSection`, `LookupOption`, `NavLink`, `PartnerModel`, `PincodeZone`, `ServiceableCity`, `SiteSetting`, `TrustMetric`, `WorkflowStep`
- **`catalog`:** `CatalogCategory`, `HealthPackage`, `LabTest`, `PromoOffer`
- **`orders`:** `Booking`, `CustomerNotification`, `Inquiry`, `PrescriptionRequest`
- **`admin`:** `ActivityLog`, `AdminUser`, `DbBackupHistory`, `LoginOtpChallenge`, `MessageDispatchLog`, `MessageTemplate`, `MessagingConfig`, `RolePermission`, `StaffNotification`, `UiTheme`, `UserSession`

---

## 5. Backend Configuration (`application.properties`)

All runtime settings use `${ENV_VAR:default}` placeholders bound in [AppProperties.java](backend/src/main/java/com/aarogyam/web/AppProperties.java):

| Property Group | Purpose |
|---|---|
| `app.is-local` | Switches `local` vs `dns` DB & CORS targets |
| `app.local.*` / `app.dns.*` | JDBC URL, username, password, CORS origins |
| `server.port` | Defaults to `8081` locally (avoids Oracle XDB on `8080`); Render injects `PORT` |
| `spring.servlet.multipart.*` | `50MB` max file/request size (supports DB backups with uploaded binaries) |
| `app.session-expire-hours` | Staff JWT expiry (`8` hours default; `app.session-ttl-seconds` overrides when `> 0`) |
| `app.jwt-secret` | HS256 signing secret |
| `app.bind-token-ua` / `app.bind-token-ip` | Zero-Trust User-Agent and IP subnet binding (`true` default) |
| `app.security.*` | Login lockout (`5` attempts / `15` min), IP rate limits, session touch interval (`60s`) |
| `app.defaults.*` | Default `theme-code` (`midnight-indigo`) and `avatar-color` (`#4E47B5`) |
| `app.ws.staff-notifications-path` | WebSocket path (`/ws/staff-notifications`) |
| `app.upload.max-rx-bytes` | Max prescription upload size (`10MB`) |
| `app.mail.*` | HTTPS multi-channel Email/SMS/WhatsApp config (`app.mail.provider`: `auto` \| `brevo` \| `resend` \| `smtp`, `http-timeout-ms`, `daily-limit: 300`, `daily-warn-percent: 80`, `from`, `from-name`, `brevo.{api-url,api-key,sms-api-url,sms-sender,whatsapp-api-url,whatsapp-sender-number,whatsapp-template-id}`, `resend.*`). No SMTP username/password stored in `application.properties`. Every dispatch is logged to `admin.message_dispatch_log`. |
| `app.two-factor.*` | Email OTP 2FA (`enabled`, `otp-length: 6`, `otp-expire-minutes: 5`, `max-attempts: 5`, `max-resends: 3`, `resend-cooldown-seconds: 30`) |
| `app.keep-alive.*` | Self keep-alive scheduler (`enabled`, `only-when-dns`, `interval-ms: 600000`, `initial-delay-ms: 60000`, `timeout-ms`, `url`) |

---

## 6. Security & Zero-Trust Architecture (VAPT / IDOR)

1. **`SecurityHeadersAndRateLimitFilter`** (highest precedence):
   - Headers: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy`, `X-XSS-Protection: 0`, strict API `CSP`, `Cache-Control: no-store` on `/api/admin/**`, and `HSTS` in DNS mode.
   - Sliding-window IP rate limiting (`429`) on login, booking tracking, and public submissions.
2. **`PayloadSecurityFilter`** (second precedence):
   - Blocks null bytes (`\0` / `%00`), path traversal (`../`, `..\`), and SQLi probes in URLs/query strings.
   - Blocks prototype-pollution keys (`__proto__`, `constructor.prototype`) in JSON bodies.
   - Blocks mass-assignment / privilege-escalation keys (`role`, `userId`, `active`, `passwordHash`, `tokenVersion`, `allowedPages`, `allowedActions`, etc.) on `/api/admin/profile/**` and `recipientUserId`/`userId` on `/api/admin/staff-notifications/**`.
3. **`AdminSessionService` (DB-backed Zero-Trust JWT)**:
   - Every login stores a row in `admin.user_session` and binds `uah` (SHA-256 of normalized `User-Agent`) + `iph` (SHA-256 of IPv4 `/24` or IPv6 `/48` subnet).
   - Validates constant-time HS256 signature, expiry, live DB session (`is_revoked = FALSE`), active user, `token_version`, `User-Agent` hash, and IP subnet hash on every request.
   - Mismatched UA/IP triggers `401`, auto-revokes the session, logs `TOKEN_REPLAY_BLOCKED`, and alerts both the user and `SUPER_ADMIN`.
   - Query-string `?token=...` is permitted only on `/file` downloads and WebSocket handshakes.
4. **`ApiSecurityInterceptor` (Fail-Closed RBAC)**:
   - Validates trusted `Origin` header on state-changing requests.
   - Default-deny for unmapped `/api/admin/**` routes (except `SUPER_ADMIN`).
   - Enforces live `admin.role_permission` page + HTTP-method action permissions on every request.
   - Logs all denied/tampered attempts under `SECURITY` in `admin.activity_log`.
5. **`PasswordSecurityUtil`**:
   - Salted `PBKDF2WithHmacSHA256` (120,000 iterations), constant-time verification, password strength enforcement, and auto-upgrade of legacy SHA-256 hashes on login.
6. **IDOR & Upload Safety**:
   - Customer notification mark-read requires matching `phone` verified against the owner.
   - Staff profile, theme, activity, and notification endpoints always scope strictly to `session.userId()`.
   - Prescription uploads verify actual file magic bytes (PDF/JPEG/PNG/WEBP), sanitize filenames, and enforce size limit; downloads set `nosniff` and `attachment` for non-images.
   - Global exception handler prevents stack trace / SQL leaks and returns clean `404` for `NoResourceFoundException`.

---

## 7. Backend API Reference

### Health & Public APIs
| Area | Endpoints |
|---|---|
| **Health / Keep-Alive** | `GET /`, `GET /api/test/keep-alive` (includes `startedAt`, `restarting`, `restartCount`, `scheduler`) |
| **Site Content** | `GET /api/site/bootstrap`, `GET /api/site/home`, `GET /api/site/partners`, `GET /api/site/hero-slides/{id}/image` |
| **Catalog** | `GET /api/tests`, `/api/tests/categories`, `/api/packages`, `/api/packages/categories`, `/api/categories`, `/api/offers`, `/api/offers/validate`, `/api/search`, `/api/pincode/{pincode}` |
| **Bookings** | `POST /api/bookings`, `GET /api/bookings/track` |
| **Prescriptions** | `POST /api/prescriptions` (multipart, magic-byte validated) |
| **Inquiries** | `POST /api/inquiries` |
| **Customer Alerts** | `GET /api/notifications`, `PATCH /api/notifications/{id}/read?phone=...`, `POST /api/notifications/read-all?phone=...` |

### Protected Staff / Admin APIs (`/api/admin/**` + WebSocket)
| Area | Endpoints |
|---|---|
| **Auth** | `POST /api/admin/auth/login` (returns JWT or `requiresOtp` challenge with `availableChannels`: `EMAIL`, `SMS`, `WHATSAPP`), `POST /api/admin/auth/verify-otp`, `POST /api/admin/auth/resend-otp` (supports switching `channel`), `GET /api/admin/auth/me`, `POST /api/admin/auth/logout`, `POST /api/admin/auth/change-password` |
| **Self-Service Profile & Themes** | `GET /api/admin/themes`, `GET/PUT /api/admin/profile`, `PUT /api/admin/profile/theme`, `GET /api/admin/profile/activity` |
| **Staff Notifications** | `GET /api/admin/staff-notifications`, `PATCH .../staff-notifications/{id}/read`, `POST .../staff-notifications/read-all`, `DELETE .../staff-notifications/{id}`, **`WS /ws/staff-notifications?token=...`** |
| **Dashboard & Lookups** | `GET /api/admin/overview`, `GET /api/admin/lookups`, `GET /api/admin/staff-options` |
| **Bookings** | `GET /api/admin/bookings`, `PATCH .../assign`, `PATCH .../status`, `POST .../message-sent`, `POST .../auto-retry`, `DELETE .../{id}` |
| **Prescriptions & Inquiries** | `GET/DELETE /api/admin/prescriptions`, `GET .../{id}/file`, `PATCH .../{id}/status`; `GET/DELETE /api/admin/inquiries`, `PATCH .../{id}/status` |
| **Messages & Gateway** | `GET /api/admin/notifications`, `POST .../{id}/channel-sent`, `POST .../{id}/auto-retry`, `GET /api/admin/message-logs` (+ `/quota` daily free email limit/remaining/sent/failed summary, permission-filtered Email/SMS/WA dispatch history with full content viewer, filters & date range; `LOGIN_OTP` restricted to `SUPER_ADMIN`/`ADMIN`), `GET /api/admin/message-templates`, `PUT .../{id}` (`MANAGE_TEMPLATES` only), `POST .../{id}/preview`, `GET/PUT /api/admin/messaging-config`, `POST .../test` (tests WA + SMS + optional Email) |
| **Catalog CRUD** | `/api/admin/packages`, `/api/admin/tests`, `/api/admin/categories`, `/api/admin/offers` (`GET/POST/PUT/DELETE`) |
| **CMS CRUD** | `/api/admin/cms/{settings,nav-links,home-sections,hero-slides,metrics,workflow-steps,advantages,faqs,partner-models,cities,slots}` (+ `home-sections/reorder`, `hero-slides/{id}/image`) |
| **Users, Roles & Audit** | `GET/POST /api/admin/users`, `PUT /api/admin/users/{id}` (compulsory validated email & 10-digit mobile), `PATCH /api/admin/users/{id}/active`, `PATCH /api/admin/users/{id}/two-factor`, `GET /api/admin/role-permissions`, `PUT .../role-permissions/{roleCode}`, `GET /api/admin/activity-logs` |
| **Database Export / Import / Restart** | `GET /api/admin/database/summary`, `GET /api/admin/database/history`, `GET /api/admin/database/export` (`SQL` default, `SQL_DATA_ONLY`, `JSON`, `CSV_ZIP`, `XML`), `POST /api/admin/database/preview`, `POST /api/admin/database/import`, `POST /api/admin/database/restart` |

---

## 8. RBAC Roles, Pages & Actions

Roles stored in `admin.role_permission`: **`SUPER_ADMIN`**, **`ADMIN`**, **`PHLEBOTOMIST`**, **`LAB_TECHNICIAN`**, **`PATHOLOGIST`**.

- **Page Keys:** `OVERVIEW`, `BOOKINGS`, `MESSAGES`, `PRESCRIPTIONS`, `INQUIRIES`, `PACKAGES`, `TESTS`, `CATEGORIES`, `OFFERS`, `CMS_SECTIONS`, `CMS_SETTINGS`, `CMS_CONTENT`, `USERS`, `AUDIT_LOGS`, `DB_BACKUP`
- **Action Keys:** `ASSIGN_STAFF`, `UPDATE_ANY_STATUS`, `DELETE_BOOKING`, `AUTO_SEND`, `MANAGE_GATEWAY`, `MANAGE_TEMPLATES`, `CONFIRM_VISIT`, `MARK_SAMPLE_COLLECTED`, `MARK_PROCESSING`, `MARK_REPORT_READY`, `ADD_NOTES`, `MANAGE_PRESCRIPTIONS`, `REVIEW_PRESCRIPTIONS`, `DELETE_PRESCRIPTION`, `MANAGE_INQUIRIES`, `MANAGE_CATALOG`, `MANAGE_CMS`, `MANAGE_USERS`, `VIEW_AUDIT_LOGS`, `EXPORT_DATABASE`, `IMPORT_DATABASE`, `RESTART_BACKEND`

---

## 9. Frontend Architecture (Angular 19)

- **Global Interceptors** ([app.config.ts](frontend/src/app/app.config.ts)):
  - `loadingInterceptor` → [LoadingService](frontend/src/app/core/loading.service.ts) → [GlobalLoaderComponent](frontend/src/app/core/global-loader.component.ts) (glowing top progress bar + compact light frosted-glass bottom-center pill shown only after `350ms` with friendly context-aware copy; skips background polling URLs and `X-Skip-Loader`).
  - `adminAuthExpiredInterceptor` → clears local session and redirects to `/staff/login?reason=session_expired` on `401`.
- **Public Routes:** `/`, `/packages`, `/tests`, `/book`, `/reports`, `/partners`, `/contact`
- **Staff Routes (`/staff`, guarded by `staffAuthGuard` + `staffRoleGuard`):**
  - `/staff/login`
  - `/staff` (`overview`), `/staff/bookings`, `/staff/messages`, `/staff/prescriptions`, `/staff/inquiries`
  - `/staff/packages`, `/staff/tests`, `/staff/categories`, `/staff/offers`
  - `/staff/cms/sections`, `/staff/cms/settings`, `/staff/cms/content`
  - `/staff/users` (users + role pages/actions matrix), `/staff/audit-logs`, `/staff/database` (multi-format `.sql`-default export/import, history, graceful backend restart with custom modals)
  - `/staff/profile` (self-service profile, DB theme gallery, notifications inbox, password/security, personal activity log — accessible to all logged-in staff)
- **Staff Shell Highlights** ([staff-shell.component.ts](frontend/src/app/staff/staff-shell.component.ts)):
  - Live DB-driven CSS variable theming per user (6 themes including Dark Obsidian).
  - Topbar theme picker popover saved immediately to `admin.admin_user.preferred_theme`.
  - Real-time WebSocket **🔔 Notification Bell** opening a **right-side slide-over drawer** (`LIVE`/`SYNC` pill, `All`/`Unread` tabs, severity bars, relative time, mark-read/all-read/dismiss) plus floating live toast popups.

---

## 10. Database Backup & Restore Engine

- [DatabaseExportFormats.java](backend/src/main/java/com/aarogyam/web/DatabaseExportFormats.java) generates:
  - **`SQL` (default):** `BEGIN`/`COMMIT`, `CREATE SCHEMA IF NOT EXISTS`, `DROP TABLE IF EXISTS ... CASCADE` (reverse FK order), `CREATE SEQUENCE` + `ALTER SEQUENCE ... OWNED BY`, `CREATE TABLE` with PK/UNIQUE/CHECK constraints, `INSERT INTO` (with `E'...'` escapes & `decode('<base64>', 'base64')` for `BYTEA`), `ALTER TABLE ... FOREIGN KEY`, `CREATE [UNIQUE] INDEX IF NOT EXISTS`, and `setval(...)` resets.
  - **`SQL_DATA_ONLY`:** `DELETE FROM` + `INSERT INTO` + `setval(...)`.
  - **`JSON`**, **`CSV_ZIP`** (table CSVs + `manifest.json`), and **`XML`**.
- [DatabaseImportParsers.java](backend/src/main/java/com/aarogyam/web/DatabaseImportParsers.java) handles PostgreSQL-aware SQL splitting, safety blocklisting, CSV RFC-4180 parsing, and XXE-safe XML parsing.
- All imports run in a single `TransactionTemplate` (`REQUIRES_NEW`) so failures roll back atomically and `admin.db_backup_history` records both `SUCCESS` and `FAILED` entries permanently (excluded from `DROP`/`TRUNCATE`/`DELETE`).

---

## 11. Local Development & Deployment

- **Local PostgreSQL:** Database `aarogyam` owned by `aarogyam_user` (`localhost:5432`). Liquibase creates all schemas, tables, seed data, and indexes on startup.
- **Quick Start (Windows):** Run `start.bat` (starts backend on `8081` + frontend on `4200`); stop with `stop.bat`.
- **Manual Build Checks:**
  - Backend: `mvn -f backend/pom.xml clean compile -DskipTests`
  - Frontend: `npm --prefix frontend exec -- ng build --configuration development`
- **Production Deployment:**
  - **Render (Backend):** Set `APP_IS_LOCAL=false`, `NEON_DB_URL`, `DB_USER`, `DB_PASSWORD`, `CORS_ORIGIN`, `APP_JWT_SECRET`. `KeepAliveScheduler` pings `/api/test/keep-alive` every 10 min in DNS mode (pair with an external cron like cron-job.org / UptimeRobot to wake sleeping free-tier containers).
  - **Vercel (Frontend):** Set `API_ENV.isLocal = false` in `frontend/src/app/core/constant.ts`.
