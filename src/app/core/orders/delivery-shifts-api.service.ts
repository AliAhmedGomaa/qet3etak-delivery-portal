import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, from, switchMap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { getCurrentPosition } from '../auth/auth.service';

export interface DeliveryShift {
  id: string;
  deliveryGuyId: string;
  branchId?: string;
  clockInAt: string;
  clockOutAt?: string | null;
  hoursWorked: number;
  hourlyRate: number;
  earnedAmount: number;
}

@Injectable({ providedIn: 'root' })
export class DeliveryShiftsApiService {
  private readonly http = inject(HttpClient);
  private readonly base = `${environment.apiUrl}/delivery/shifts`;

  active(): Observable<DeliveryShift | null> {
    return this.http.get<DeliveryShift | null>(`${this.base}/active`);
  }

  clockIn(): Observable<DeliveryShift> {
    return from(getCurrentPosition()).pipe(
      switchMap((pos) =>
        this.http.post<DeliveryShift>(`${this.base}/clock-in`, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      ),
    );
  }

  clockOut(): Observable<DeliveryShift> {
    return from(getCurrentPosition()).pipe(
      switchMap((pos) =>
        this.http.post<DeliveryShift>(`${this.base}/clock-out`, {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }),
      ),
    );
  }
}
