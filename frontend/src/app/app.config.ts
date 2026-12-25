import { ApplicationConfig, inject, provideZoneChangeDetection } from '@angular/core';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { HttpErrorResponse, HttpInterceptorFn, provideHttpClient, withInterceptors } from '@angular/common/http';
import { catchError, throwError } from 'rxjs';
import { routes } from './app.routes';
import { AdminApiService } from './staff/core/admin-api.service';
import { loadingInterceptor } from './core/loading.interceptor';

const adminAuthExpiredInterceptor: HttpInterceptorFn = (req, next) => {
  // Public website APIs do not use sessions or JWT tokens — pass through untouched
  if (!req.url.includes('/api/admin/') || req.url.includes('/api/admin/auth/login')) {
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
