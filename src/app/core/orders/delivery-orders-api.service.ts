import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { Paginated } from '../pagination';

export type OrderStatus = 'RECEIVED' | 'SHIPPED' | 'DELIVERED';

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
  shopCity?: string;
  shopAddress?: string;
  shopLocationLat?: number;
  shopLocationLng?: number;
  status: OrderStatus;
  paymentMethod: string;
  items: DeliveryOrderItem[];
  subtotal?: number;
  total: number;
  deliveryFee?: number;
  deliveryGuyName?: string;
  deliveryPhotoUrl?: string;
  deliveredAt?: string;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
  statusHistory?: Array<{ status: string; at: string; note?: string }>;
}

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  RECEIVED: 'مستلم',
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

  markShipped(id: string, note?: string): Observable<DeliveryOrder> {
    return this.http.patch<DeliveryOrder>(`${this.base}/${id}/ship`, { note });
  }

  markDelivered(
    id: string,
    photo: File,
    note?: string,
  ): Observable<DeliveryOrder> {
    const form = new FormData();
    form.append('photo', photo);
    if (note?.trim()) form.append('note', note.trim());
    return this.http.patch<DeliveryOrder>(`${this.base}/${id}/deliver`, form);
  }

  updateDeliveryPhoto(id: string, photo: File): Observable<DeliveryOrder> {
    const form = new FormData();
    form.append('photo', photo);
    return this.http.patch<DeliveryOrder>(
      `${this.base}/${id}/delivery-photo`,
      form,
    );
  }
}
