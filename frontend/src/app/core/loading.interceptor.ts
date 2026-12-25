import { inject } from '@angular/core';
import { HttpInterceptorFn } from '@angular/common/http';
import { finalize } from 'rxjs';
import { LoadingService } from './loading.service';
import { APP_CONSTANTS } from './constant';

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
  loading.show();
  return next(req).pipe(finalize(() => loading.hide()));
};
