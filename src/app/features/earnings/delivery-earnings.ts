import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { DecimalPipe } from '@angular/common';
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
import { formatDateTime12, formatEgp } from '../../core/format';
import { PushNotificationService } from '../../core/push/push-notification.service';

function formatElapsed(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function formatClock12(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  let h = d.getHours();
  const m = d.getMinutes();
  const period = h >= 12 ? 'م' : 'ص';
  h = h % 12 || 12;
  return `${h}:${String(m).padStart(2, '0')} ${period}`;
}

@Component({
  selector: 'app-delivery-earnings',
  imports: [DecimalPipe, FormsModule, RouterLink],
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

      <article class="shift" [class.on]="!!activeShift()">
        <div class="shift-info">
          <strong>تسجيل الحضور</strong>
          @if (activeShift(); as s) {
            <div class="timer" aria-live="polite">
              <span class="timer-label">وقت العمل الآن</span>
              <strong class="timer-value" dir="ltr">{{ workedLabel() }}</strong>
            </div>
            <span class="shift-meta">
              بدأت الساعة {{ formatClockIn(s.clockInAt) }}
              @if (s.hourlyRate > 0) {
                · تقديري {{ money(liveEarn()) }}
              }
            </span>
          } @else {
            <span>سجّل دخولك من موقع العمل لبدء احتساب الساعات</span>
          }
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
            <strong>{{ money(d.monthFeesEarned) }}</strong>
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
              <strong>{{ money(d.pendingFees) }}</strong>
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
            <strong>{{ money(d.lifetimeFeesEarned) }}</strong>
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
                      <em>{{ money(row.deliveryFee) }}</em>
                    }
                    @if (row.deliveredAt) {
                      <small>{{ when(row.deliveredAt) }}</small>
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
    .shift.on {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
      background: linear-gradient(145deg, var(--accent-soft), var(--surface));
    }
    .shift-info {
      display: grid;
      gap: 0.35rem;
      min-width: 0;
    }
    .shift-info > strong {
      display: block;
      font-size: 0.9rem;
    }
    .shift-info > span,
    .shift-meta {
      color: var(--ink-muted);
      font-size: 0.85rem;
    }
    .timer {
      display: grid;
      gap: 0.15rem;
    }
    .timer-label {
      font-size: 0.75rem;
      font-weight: 700;
      color: var(--ink-muted);
    }
    .timer-value {
      font-size: 1.85rem;
      font-weight: 800;
      font-variant-numeric: tabular-nums;
      letter-spacing: 0.04em;
      color: var(--ink);
      line-height: 1.1;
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
      align-self: center;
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
  private readonly nowTick = signal(Date.now());

  protected readonly workedLabel = computed(() => {
    const shift = this.activeShift();
    if (!shift) return '00:00:00';
    return formatElapsed(this.nowTick() - new Date(shift.clockInAt).getTime());
  });

  protected readonly liveEarn = computed(() => {
    const shift = this.activeShift();
    if (!shift || !(shift.hourlyRate > 0)) return 0;
    const hours =
      Math.max(0, this.nowTick() - new Date(shift.clockInAt).getTime()) / 3_600_000;
    return Math.round(hours * shift.hourlyRate * 100) / 100;
  });

  constructor() {
    effect((onCleanup) => {
      if (!this.activeShift()) return;
      this.nowTick.set(Date.now());
      const id = setInterval(() => this.nowTick.set(Date.now()), 1000);
      onCleanup(() => clearInterval(id));
    });
  }

  ngOnInit(): void {
    this.load();
    this.loadShift();
  }

  protected formatClockIn(iso: string): string {
    return formatClock12(iso);
  }

  protected money(amount: number | null | undefined): string {
    return formatEgp(amount);
  }

  protected when(iso: string): string {
    return formatDateTime12(iso);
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
