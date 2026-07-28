import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';

export const deliveryAuthGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (!auth.isActive()) {
    return router.createUrlTree(['/inactive']);
  }
  return true;
};

export const deliveryGuestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) return true;
  if (!auth.isActive()) {
    return router.createUrlTree(['/inactive']);
  }
  return router.createUrlTree(['/earnings']);
};

export const deliveryInactiveGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  if (!auth.isAuthenticated()) {
    return router.createUrlTree(['/login']);
  }
  if (auth.isActive()) {
    return router.createUrlTree(['/earnings']);
  }
  return true;
};
