import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AdminApiService } from './admin-api.service';

export const staffAuthGuard: CanActivateFn = () => {
  const api = inject(AdminApiService);
  const router = inject(Router);
  if (!api.session()?.token) {
    return router.createUrlTree(['/staff/login']);
  }
  return true;
};

export const staffLoginGuard: CanActivateFn = () => {
  const api = inject(AdminApiService);
  const router = inject(Router);
  if (api.session()?.token) {
    return router.createUrlTree(['/staff']);
  }
  return true;
};

export const staffRoleGuard: CanActivateFn = (route) => {
  const api = inject(AdminApiService);
  const router = inject(Router);
  if (!api.session()?.token) {
    return router.createUrlTree(['/staff/login']);
  }
  const requiredPage = route.data?.['page'] as string | undefined;
  if (!requiredPage || api.hasPage(requiredPage)) {
    return true;
  }
  return router.createUrlTree(['/staff']);
};
