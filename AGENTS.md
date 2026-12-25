---
description: Mandatory configuration, constants, and URL centralization rules for Aarogyam Diagnostic Centre (backend & frontend).
---

# Project Configuration & Constants Rules

Always follow these rules when adding or modifying code in this repository.

## 1. Backend (`backend/`) — Use `application.properties`

- Do **not** hardcode static configuration values in Java classes (URLs, CORS origins, ports, timeouts, intervals, rate limits, lockout thresholds, session TTLs, upload size limits, default theme/avatar values, WebSocket paths, feature flags, etc.).
- Define every configurable value in `backend/src/main/resources/application.properties` using `${ENV_VAR:default}` placeholders.
- Bind and access properties through `com.aarogyam.web.AppProperties` (never duplicate fallback strings like `"http://localhost:4200,http://localhost:4300"` in controllers, filters, or config classes).

```java
// ❌ BAD
if (attempts >= 5) { ... }
String[] origins = new String[] { "http://localhost:4200,http://localhost:4300" };

// ✅ GOOD
if (attempts >= props.getSecurity().getMaxFailedLoginAttempts()) { ... }
String[] origins = props.effectiveCorsOrigins();
```

## 2. Frontend (`frontend/`) — Use `constant.ts` for Constants & Messages

- Do **not** hardcode reusable static values inside Angular components or services: default values, timings/poll intervals, limits, regexes, storage keys, dropdown/filter lists, RBAC page/action keys, color palettes, icon/badge mappings, validation errors, toast/status text, or confirmation modal copy.
- Define all public constants under `APP_CONSTANTS` and staff/admin constants under `ADMIN_CONSTANTS` in `frontend/src/app/core/constant.ts`.

```typescript
// ❌ BAD
setTimeout(() => ..., 25000);
this.errorMsg.set('Full name is required.');

// ✅ GOOD
setTimeout(() => ..., ADMIN_CONSTANTS.TIMING.STAFF_NOTIFICATION_POLL_MS);
this.errorMsg.set(ADMIN_CONSTANTS.MESSAGES.PROFILE_NAME_REQUIRED);
```

## 3. Frontend (`frontend/`) — Use `rest.url.ts` for All API & WebSocket URLs

- Do **not** hardcode `/api/...` or `/ws/...` URLs or concatenate endpoint paths inside components or services.
- Define every endpoint in `frontend/src/app/core/rest.url.ts` (`REST_URLS`, `ADMIN_REST_URLS`, `WS_URLS`) using `resolveApiUrl(...)` or `resolveWsUrl(...)`.

```typescript
// ❌ BAD
this.http.get(`${API_BASE_URL}/api/admin/database/summary`);
new WebSocket(`wss://.../ws/staff-notifications?token=${token}`);

// ✅ GOOD
this.get(ADMIN_REST_URLS.DATABASE_SUMMARY);
new WebSocket(`${WS_URLS.STAFF_NOTIFICATIONS()}?token=${encodeURIComponent(token)}`);
```

## 4. Keep `PROJECT_ARCHITECTURE.md` Up to Date

- Whenever you **add, modify, or remove** any feature, backend controller/endpoint, WebSocket path, JPA model/table, Liquibase changelog, security/interceptor rule, `application.properties` key, Angular route, staff/public page, or major service, you **must** update `PROJECT_ARCHITECTURE.md` in the same task so it always reflects the live codebase.

## Quick Checklist Before Finishing Any Edit

- [ ] New backend static/config values added to `application.properties` and read via `AppProperties`.
- [ ] New frontend static values, defaults, timings, and messages added to `frontend/src/app/core/constant.ts`.
- [ ] New frontend HTTP and WebSocket URLs added to `frontend/src/app/core/rest.url.ts`.
- [ ] `PROJECT_ARCHITECTURE.md` updated to reflect any code, API, route, DB, or config changes.
