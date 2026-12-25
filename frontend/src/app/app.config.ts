import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { routes } from './app.routes';
import { AdminApiService } from './staff/core/admin-api.service';
import { loadingInterceptor } from './core/loading.interceptor';
import { ADMIN_REST_URLS } from './core/rest.url';

const PUBLIC_ADMIN_AUTH_URLS = [
  ADMIN_REST_URLS.AUTH_LOGIN,
  ADMIN_REST_URLS.AUTH_VERIFY_OTP,
  ADMIN_REST_URLS.AUTH_RESEND_OTP
];

const adminAuthExpiredInterceptor: HttpInterceptorFn = (req, next) => {
  // Public website APIs and unauthenticated login/2FA endpoints do not trigger session-expired redirects
  if (!req.url.startsWith(ADMIN_REST_URLS.ADMIN_API_BASE) || PUBLIC_ADMIN_AUTH_URLS.some(u => req.url.startsWith(u))) {
    return next(req);
  }
  const adminApi = inject(AdminApiService);
  const router = inject(Router);
  return next(req).pipe(
    catchError((err: HttpErrorResponse) => {
      if (err.status === 401 && adminApi.session()) {
        adminApi.clearLocalSession();
        if (router.url.startsWith('/staff')) {
          router.navigate(['/staff/login'], { queryParams: { reason: 'session_expired' } });
        }
      }
      return throwError(() => err);
    })
  );
};

export const appConfig: ApplicationConfig = {
  providers: [
    provideZoneChangeDetection({ eventCoalescing: true }),
    provideRouter(routes, withComponentInputBinding()),
    provideHttpClient(withInterceptors([loadingInterceptor, adminAuthExpiredInterceptor]))
  ]
};
