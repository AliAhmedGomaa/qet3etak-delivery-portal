import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe, DecimalPipe } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import {
  DeliveryEarnings,
  DeliveryEarningsApiService,
  currentYearMonth,
} from '../../core/orders/delivery-earnings-api.service';
import {
  DeliveryShift,
  DeliveryShiftsApiService,
} from '../../core/orders/delivery-shifts-api.service';
import { PushNotificationService } from '../../core/push/push-notification.service';

@Component({
  selector: 'app-delivery-earnings',
  imports: [CurrencyPipe, DatePipe, DecimalPipe, FormsModule, RouterLink],
  template: `
    <section class="page safe-area-page" dir="rtl">
      <header>
        <div>
          <h1>أرباحي</h1>
          <p>ملخص أجرة التوصيل وساعات العمل</p>
        </div>
        <label>
          الشهر
          <input type="month" [ngModel]="month()" (ngModelChange)="onMonth($event)" />
        </label>
      </header>

      <article class="shift">
        <div>
          <strong>تسجيل الحضور</strong>
          <span>
            @if (activeShift(); as s) {
              بدأت الساعة {{ s.clockInAt | date: 'HH:mm' }}
            } @else {
              سجّل دخولك من موقع العمل لبدء احتساب الساعات
            }
          </span>
        </div>
        <button type="button" [disabled]="shiftBusy()" (click)="toggleShift()">
          {{
            shiftBusy()
              ? '…'
              : activeShift()
                ? 'تسجيل انصراف'
                : 'تسجيل حضور'
          }}
        </button>
        @if (shiftError()) {
          <p class="err">{{ shiftError() }}</p>
        }
      </article>

      @if (!push.enabled() && push.supported()) {
        <button type="button" class="nudge" (click)="push.enable()">
          فعّل الإشعارات ليصلك تنبيه عند إسناد طلب جديد
        </button>
      }

      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
      @if (loading()) {
        <p class="muted">جارٍ التحميل…</p>
      } @else if (data(); as d) {
        <div class="hero">
          <div>
            <strong>{{ d.fullName }}</strong>
            <span>{{ d.city || 'مندوب توصيل' }}{{ d.vehicleType ? ' · ' + d.vehicleType : '' }}</span>
          </div>
          <em class="chip">{{ d.feeSummary }}</em>
        </div>

        <div class="stats">
          <article class="pay">
            <span>أرباح {{ d.month }}</span>
            <strong>{{ d.monthFeesEarned | currency: 'EGP':'symbol-narrow':'1.2-2' }}</strong>
          </article>
          @if (d.feeModel === 'HOURLY') {
            <article>
              <span>ساعات الشهر</span>
              <strong>{{ d.monthHoursWorked ?? 0 | number: '1.0-2' }}</strong>
            </article>
            <article>
              <span>ورديات الشهر</span>
              <strong>{{ d.monthShifts ?? 0 }}</strong>
            </article>
          } @else {
            <article>
              <span>توصيلات الشهر</span>
              <strong>{{ d.monthDeliveries }}</strong>
            </article>
            <article>
              <span>أتعاب معلّقة</span>
              <strong>{{ d.pendingFees | currency: 'EGP':'symbol-narrow':'1.0-2' }}</strong>
            </article>
          }
          <article>
            <span>طلبات نشطة</span>
            <strong>{{ d.activeOrders }}</strong>
          </article>
          <article>
            <span>إجمالي التوصيلات</span>
            <strong>{{ d.lifetimeDeliveries }}</strong>
          </article>
          <article>
            <span>إجمالي الأرباح</span>
            <strong>{{ d.lifetimeFeesEarned | currency: 'EGP':'symbol-narrow':'1.0-2' }}</strong>
          </article>
        </div>

        <section class="recent">
          <h2>توصيلات هذا الشهر</h2>
          @if (d.recentDeliveries.length === 0) {
            <p class="empty">لا توجد توصيلات مكتملة في هذا الشهر بعد.</p>
          } @else {
            <ul>
              @for (row of d.recentDeliveries; track row.id) {
                <li>
                  <a [routerLink]="['/orders', row.id]">
                    <div>
                      <strong dir="ltr">{{ row.orderNumber }}</strong>
                      <span>{{ row.shopName }}</span>
                    </div>
                    @if (d.feeModel !== 'HOURLY') {
                      <em>{{ row.deliveryFee | currency: 'EGP':'symbol-narrow':'1.0-2' }}</em>
                    }
                    @if (row.deliveredAt) {
                      <small>{{ row.deliveredAt | date: 'dd/MM HH:mm' }}</small>
                    }
                  </a>
                </li>
              }
            </ul>
          }
        </section>
      }
    </section>
  `,
  styles: `
    .page {
      display: grid;
      gap: 1rem;
      color: var(--ink);
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 1rem;
      align-items: end;
      flex-wrap: wrap;
    }
    h1 {
      margin: 0;
      font-size: 1.4rem;
    }
    header p {
      margin: 0.25rem 0 0;
      color: var(--ink-muted);
    }
    label {
      display: grid;
      gap: 0.25rem;
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--ink-muted);
    }
    input {
      min-height: 2.5rem;
      border: 1.5px solid var(--border);
      border-radius: 0.65rem;
      padding: 0.35rem 0.6rem;
      font: inherit;
      background: var(--input-bg);
      color: var(--ink);
    }
    .shift {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 0.9rem;
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0.65rem;
      align-items: center;
    }
    .shift strong {
      display: block;
    }
    .shift span {
      color: var(--ink-muted);
      font-size: 0.85rem;
    }
    .shift button {
      min-height: 2.6rem;
      border: 0;
      border-radius: 0.75rem;
      padding: 0 0.9rem;
      background: var(--accent);
      color: #fff;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }
    .shift button:disabled {
      opacity: 0.65;
    }
    .shift .err {
      grid-column: 1 / -1;
      margin: 0;
    }
    .nudge {
      border: 1.5px dashed color-mix(in srgb, var(--accent) 50%, var(--border));
      background: var(--accent-soft);
      color: var(--ink);
      border-radius: 0.85rem;
      padding: 0.85rem 1rem;
      font: inherit;
      font-weight: 700;
      text-align: start;
      cursor: pointer;
    }
    .hero {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 1rem;
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      align-items: center;
      flex-wrap: wrap;
    }
    .hero strong {
      display: block;
    }
    .hero span {
      color: var(--ink-muted);
      font-size: 0.85rem;
    }
    .chip {
      font-style: normal;
      font-size: 0.75rem;
      font-weight: 800;
      padding: 0.35rem 0.65rem;
      border-radius: 999px;
      background: var(--accent-soft);
      color: var(--ink);
      white-space: nowrap;
    }
    .stats {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.65rem;
    }
    article {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 0.9rem;
      display: grid;
      gap: 0.3rem;
    }
    article span {
      font-size: 0.75rem;
      color: var(--ink-muted);
      font-weight: 700;
    }
    article strong {
      font-size: 1.1rem;
    }
    .pay {
      grid-column: 1 / -1;
      background: linear-gradient(145deg, var(--accent-soft), var(--surface));
      border-color: color-mix(in srgb, var(--accent) 40%, transparent);
    }
    .recent h2 {
      margin: 0 0 0.65rem;
      font-size: 1rem;
    }
    .recent ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.5rem;
    }
    .recent a {
      display: grid;
      grid-template-columns: 1fr auto;
      gap: 0.25rem 0.75rem;
      text-decoration: none;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.85rem;
      padding: 0.8rem 0.9rem;
    }
    .recent span {
      display: block;
      color: var(--ink-muted);
      font-size: 0.85rem;
      margin-top: 0.15rem;
    }
    .recent em {
      font-style: normal;
      font-weight: 800;
      color: var(--accent);
    }
    .recent small {
      grid-column: 1 / -1;
      color: var(--ink-muted);
      font-size: 0.75rem;
    }
    .empty,
    .muted {
      color: var(--ink-soft);
      text-align: center;
      padding: 1rem;
    }
    .err {
      background: var(--danger-bg);
      color: var(--danger);
      padding: 0.75rem;
      border-radius: 0.75rem;
    }
    @media (min-width: 900px) {
      .stats {
        grid-template-columns: repeat(3, minmax(0, 1fr));
      }
      .pay {
        grid-column: auto;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeliveryEarningsPage implements OnInit {
  private readonly api = inject(DeliveryEarningsApiService);
  private readonly shiftsApi = inject(DeliveryShiftsApiService);
  protected readonly push = inject(PushNotificationService);

  protected readonly data = signal<DeliveryEarnings | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly month = signal(currentYearMonth());
  protected readonly activeShift = signal<DeliveryShift | null>(null);
  protected readonly shiftBusy = signal(false);
  protected readonly shiftError = signal<string | null>(null);

  ngOnInit(): void {
    this.load();
    this.loadShift();
  }

  protected onMonth(value: string): void {
    this.month.set(value);
    this.load();
  }

  protected toggleShift(): void {
    if (this.shiftBusy()) return;
    this.shiftBusy.set(true);
    this.shiftError.set(null);
    const req$ = this.activeShift()
      ? this.shiftsApi.clockOut()
      : this.shiftsApi.clockIn();
    req$.subscribe({
      next: (shift) => {
        this.shiftBusy.set(false);
        this.activeShift.set(shift.clockOutAt ? null : shift);
        this.load();
      },
      error: (err: {
        code?: number;
        error?: { message?: string | string[] };
        message?: string;
      }) => {
        this.shiftBusy.set(false);
        if (err?.code === 1) {
          this.shiftError.set('يجب السماح بالوصول للموقع');
          return;
        }
        const msg = err.error?.message;
        this.shiftError.set(
          Array.isArray(msg)
            ? msg.join('، ')
            : msg || err.message || 'تعذر تحديث الحضور',
        );
      },
    });
  }

  private loadShift(): void {
    this.shiftsApi.active().subscribe({
      next: (s) => this.activeShift.set(s),
      error: () => this.activeShift.set(null),
    });
  }

  private load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.get(this.month()).subscribe({
      next: (d) => {
        this.data.set(d);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('تعذر تحميل بيانات الأرباح');
      },
    });
  }
}
