import { Routes } from '@angular/router';
import {
  deliveryAuthGuard,
  deliveryGuestGuard,
  deliveryInactiveGuard,
} from './core/auth/auth.guards';

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [deliveryGuestGuard],
    loadComponent: () =>
      import('./features/login/delivery-login').then((m) => m.DeliveryLogin),
  },
  {
    path: 'inactive',
    canActivate: [deliveryInactiveGuard],
    loadComponent: () =>
      import('./features/inactive/account-inactive').then(
        (m) => m.AccountInactivePage,
      ),
  },
  {
    path: '',
    canActivate: [deliveryAuthGuard],
    loadComponent: () =>
      import('./layout/delivery-shell').then((m) => m.DeliveryShell),
    children: [
      { path: '', pathMatch: 'full', redirectTo: 'earnings' },
      {
        path: 'earnings',
        loadComponent: () =>
          import('./features/earnings/delivery-earnings').then(
            (m) => m.DeliveryEarningsPage,
          ),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('./features/orders/delivery-orders').then(
            (m) => m.DeliveryOrdersPage,
          ),
        data: { tab: 'active' },
      },
      {
        path: 'orders/:id',
        loadComponent: () =>
          import('./features/orders/delivery-order-detail').then(
            (m) => m.DeliveryOrderDetailPage,
          ),
      },
      {
        path: 'history',
        loadComponent: () =>
          import('./features/orders/delivery-orders').then(
            (m) => m.DeliveryOrdersPage,
          ),
        data: { tab: 'delivered' },
      },
    ],
  },
  { path: '**', redirectTo: 'earnings' },
];
