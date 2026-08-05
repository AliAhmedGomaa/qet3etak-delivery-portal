import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface DeliveryEarnings {
  id: string;
  fullName: string;
  phone: string;
  city: string;
  vehicleType: string;
  feeModel: string;
  flatFee: number;
  percentRate: number;
  baseFee: number;
  perItemFee: number;
  hourlyRate?: number;
  feeSummary: string;
  month: string;
  lifetimeDeliveries: number;
  lifetimeFeesEarned: number;
  monthDeliveries: number;
  monthFeesEarned: number;
  monthOrderTotal: number;
  monthHoursWorked?: number;
  monthShifts?: number;
  activeOrders: number;
  pendingFees: number;
  recentDeliveries: Array<{
    id: string;
    orderNumber: string;
    shopName: string;
    total: number;
    deliveryFee: number;
    deliveryPhotoUrl?: string;
    deliveredAt?: string;
  }>;
}

export function currentYearMonth(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

@Injectable({ providedIn: 'root' })
export class DeliveryEarningsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/delivery/earnings`;

  get(month?: string): Observable<DeliveryEarnings> {
    let params = new HttpParams();
    if (month) params = params.set('month', month);
    return this.http.get<DeliveryEarnings>(this.base, { params });
  }
}
