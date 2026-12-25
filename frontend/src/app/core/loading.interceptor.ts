import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LoadingService } from './loading.service';
import { APP_CONSTANTS } from './constant';
import { ADMIN_REST_URLS } from './rest.url';

function resolveLoaderCopy(method: string, url: string): { message: string; subMessage: string } {
  const L = APP_CONSTANTS.LOADER;
  if (url.startsWith(ADMIN_REST_URLS.AUTH_LOGIN)) {
    return { message: L.AUTH_LOGIN_MESSAGE, subMessage: L.AUTH_LOGIN_SUB_MESSAGE };
  }
  if (url.startsWith(ADMIN_REST_URLS.AUTH_VERIFY_OTP)) {
    return { message: L.AUTH_OTP_MESSAGE, subMessage: L.AUTH_OTP_SUB_MESSAGE };
  }
  if (url.startsWith(ADMIN_REST_URLS.AUTH_RESEND_OTP)) {
    return { message: L.AUTH_RESEND_MESSAGE, subMessage: L.AUTH_RESEND_SUB_MESSAGE };
  }
  const m = method.toUpperCase();
  if (m === 'POST' || m === 'PUT' || m === 'PATCH' || m === 'DELETE') {
    return { message: L.WRITE_MESSAGE, subMessage: L.WRITE_SUB_MESSAGE };
  }
  return { message: L.MESSAGE, subMessage: L.SUB_MESSAGE };
}

export const loadingInterceptor: HttpInterceptorFn = (req, next) => {
  const skipHeader = APP_CONSTANTS.LOADER.SKIP_HEADER;
  if (req.headers.has(skipHeader)) {
    const clean = req.clone({ headers: req.headers.delete(skipHeader) });
    return next(clean);
  }

  const shouldSkip = APP_CONSTANTS.LOADER.SKIP_URLS.some(part => req.url.includes(part));
  if (shouldSkip) {
    return next(req);
  }

  const loading = inject(LoadingService);
  const copy = resolveLoaderCopy(req.method, req.url);
  const id = loading.show(copy.message, copy.subMessage);
  return next(req).pipe(finalize(() => loading.hide(id)));
};
