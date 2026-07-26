import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../pagination';

export type OrderStatus = 'RECEIVED' | 'PREPARING' | 'SHIPPED' | 'DELIVERED';

export interface DeliveryOrderItem {
  productId?: string;
  title: string;
  sku?: string;
  quantity: number;
  unitPrice: number;
  lineTotal: number;
}

export interface DeliveryOrder {
  id: string;
  orderNumber: string;
  shopId: string;
  shopName: string;
  status: OrderStatus;
  paymentMethod: string;
  items: DeliveryOrderItem[];
  subtotal?: number;
  total: number;
  deliveryFee?: number;
  deliveryGuyName?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  statusHistory?: Array<{ status: string; at: string; note?: string }>;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  RECEIVED: 'مستلم',
  PREPARING: 'قيد التجهيز',
  SHIPPED: 'تم الشحن',
  DELIVERED: 'تم التسليم',
};

@Injectable({ providedIn: 'root' })
export class DeliveryOrdersApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/delivery/orders`;

  list(
    tab: 'active' | 'delivered' | 'all' = 'active',
    page = 1,
    limit = 30,
  ): Observable<Paginated<DeliveryOrder>> {
    const params = new HttpParams()
      .set('tab', tab)
      .set('page', String(page))
      .set('limit', String(limit));
    return this.http.get<Paginated<DeliveryOrder>>(this.base, { params });
  }

  get(id: string): Observable<DeliveryOrder> {
    return this.http.get<DeliveryOrder>(`${this.base}/${id}`);
  }

  markDelivered(id: string, note?: string): Observable<DeliveryOrder> {
    return this.http.patch<DeliveryOrder>(`${this.base}/${id}/deliver`, {
      note,
    });
  }
}
