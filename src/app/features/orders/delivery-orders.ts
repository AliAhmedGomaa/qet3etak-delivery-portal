import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  DeliveryOrder,
  DeliveryOrdersApiService,
  ORDER_STATUS_LABEL,
} from '../../core/orders/delivery-orders-api.service';
import { PushNotificationService } from '../../core/push/push-notification.service';

@Component({
  selector: 'app-delivery-orders',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="page safe-area-page" dir="rtl">
      <header>
        <div>
          <h1>{{ tab() === 'delivered' ? 'الطلبات المسلّمة' : 'طلباتي النشطة' }}</h1>
          <p>
            {{
              tab() === 'delivered'
                ? 'سجل الطلبات التي تم تسليمها'
                : 'الطلبات المسندة إليك — أكّد التسليم عند الوصول'
            }}
          </p>
        </div>
        <button type="button" class="refresh" (click)="load()">تحديث</button>
      </header>

      @if (!push.enabled() && push.supported() && tab() === 'active') {
        <button type="button" class="nudge" (click)="push.enable()">
          فعّل الإشعارات لتصل تنبيهات الطلبات الجديدة
        </button>
      }

      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
      @if (loading()) {
        <p class="muted">جارٍ التحميل…</p>
      } @else if (orders().length === 0) {
        <p class="empty">
          {{ tab() === 'delivered' ? 'لا توجد طلبات مسلّمة بعد.' : 'لا توجد طلبات نشطة الآن.' }}
        </p>
      } @else {
        <ul class="list">
          @for (o of orders(); track o.id) {
            <li>
              <a [routerLink]="['/orders', o.id]" class="card">
                <div class="card__top">
                  <strong dir="ltr">{{ o.orderNumber }}</strong>
                  <em [attr.data-status]="o.status">{{ statusLabel(o.status) }}</em>
                </div>
                <span class="shop">{{ o.shopName }}</span>
                <div class="card__meta">
                  <span>{{ o.total | currency: 'EGP':'symbol-narrow':'1.0-2' }}</span>
                  <span>{{ o.items.length || 0 }} أصناف</span>
                  @if (o.createdAt) {
                    <span>{{ o.createdAt | date: 'dd/MM HH:mm' }}</span>
                  }
                </div>
              </a>
            </li>
          }
        </ul>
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
      align-items: start;
    }
    h1 {
      margin: 0;
      font-size: 1.35rem;
    }
    p {
      margin: 0.25rem 0 0;
      color: var(--ink-muted);
    }
    .refresh {
      border: 1.5px solid var(--border);
      background: var(--surface);
      color: var(--ink);
      border-radius: 0.65rem;
      min-height: 2.4rem;
      padding: 0 0.85rem;
      font: inherit;
      font-weight: 700;
      cursor: pointer;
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
    .list {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.65rem;
    }
    .card {
      display: grid;
      gap: 0.4rem;
      text-decoration: none;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 0.95rem 1rem;
    }
    .card__top {
      display: flex;
      justify-content: space-between;
      gap: 0.5rem;
      align-items: center;
    }
    .card__top em {
      font-style: normal;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 0.25rem 0.55rem;
      border-radius: 999px;
      background: var(--surface-muted);
      color: var(--ink-muted);
    }
    .card__top em[data-status='SHIPPED'] {
      background: color-mix(in srgb, var(--accent) 18%, transparent);
      color: var(--accent);
    }
    .card__top em[data-status='DELIVERED'] {
      background: var(--chip-ok-bg, #dcfce7);
      color: var(--chip-ok-ink, #166534);
    }
    .shop {
      font-weight: 700;
    }
    .card__meta {
      display: flex;
      flex-wrap: wrap;
      gap: 0.65rem;
      font-size: 0.8rem;
      color: var(--ink-muted);
      font-weight: 600;
    }
    .err {
      background: var(--danger-bg);
      color: var(--danger);
      padding: 0.75rem;
      border-radius: 0.75rem;
    }
    .muted,
    .empty {
      color: var(--ink-soft);
      text-align: center;
      padding: 2rem 1rem;
    }
    @media (min-width: 900px) {
      .list {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeliveryOrdersPage implements OnInit {
  private readonly api = inject(DeliveryOrdersApiService);
  private readonly route = inject(ActivatedRoute);
  protected readonly push = inject(PushNotificationService);

  protected readonly tab = signal<'active' | 'delivered'>('active');
  protected readonly orders = signal<DeliveryOrder[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);

  ngOnInit(): void {
    const dataTab = this.route.snapshot.data['tab'];
    this.tab.set(dataTab === 'delivered' ? 'delivered' : 'active');
    this.load();
  }

  protected statusLabel(status: DeliveryOrder['status']): string {
    return ORDER_STATUS_LABEL[status] ?? status;
  }

  protected load(): void {
    this.loading.set(true);
    this.error.set(null);
    this.api.list(this.tab()).subscribe({
      next: (res) => {
        this.orders.set(res.items ?? []);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('تعذر تحميل الطلبات');
      },
    });
  }
}
