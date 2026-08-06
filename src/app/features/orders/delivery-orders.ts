import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import {
  DeliveryOrder,
  DeliveryOrdersApiService,
  ORDER_STATUS_LABEL,
} from '../../core/orders/delivery-orders-api.service';
import {
  formatDateTime12,
  formatEgp,
  itemsLabel,
} from '../../core/format';
import { PushNotificationService } from '../../core/push/push-notification.service';

@Component({
  selector: 'app-delivery-orders',
  imports: [RouterLink],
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
                  <strong class="order-no" dir="ltr">{{ o.orderNumber }}</strong>
                  <em [attr.data-status]="o.status">{{ statusLabel(o.status) }}</em>
                </div>
                <span class="shop">{{ o.shopName }}</span>
                <div class="card__meta">
                  <span class="price">{{ money(o.total) }}</span>
                  <span class="dot" aria-hidden="true">·</span>
                  <span>{{ items(o.items.length) }}</span>
                  @if (when(o); as t) {
                    <span class="dot" aria-hidden="true">·</span>
                    <span class="when">{{ t }}</span>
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
    header p {
      margin: 0.25rem 0 0;
      color: var(--ink-muted);
      font-size: 0.9rem;
      line-height: 1.4;
    }
    .refresh {
      flex-shrink: 0;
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
      gap: 0.75rem;
      grid-template-columns: 1fr;
    }
    .card {
      display: grid;
      gap: 0.45rem;
      text-decoration: none;
      color: inherit;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 1rem 1.05rem;
      min-height: 5.5rem;
      transition: border-color 0.15s ease, box-shadow 0.15s ease;
    }
    .card:hover {
      border-color: color-mix(in srgb, var(--accent) 45%, var(--border));
      box-shadow: 0 6px 18px rgba(15, 23, 42, 0.08);
    }
    .card__top {
      display: flex;
      justify-content: space-between;
      gap: 0.65rem;
      align-items: center;
    }
    .order-no {
      font-size: 0.82rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: var(--ink-muted);
    }
    .card__top em {
      flex-shrink: 0;
      font-style: normal;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 0.28rem 0.6rem;
      border-radius: 999px;
      background: var(--surface-muted);
      color: var(--ink-muted);
      white-space: nowrap;
    }
    .card__top em[data-status='RECEIVED'] {
      background: color-mix(in srgb, #64748b 18%, transparent);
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
      font-weight: 800;
      font-size: 1.05rem;
      line-height: 1.3;
      overflow-wrap: anywhere;
    }
    .card__meta {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.35rem 0.15rem;
      margin-top: 0.15rem;
      font-size: 0.82rem;
      color: var(--ink-muted);
      font-weight: 600;
    }
    .card__meta .price {
      color: var(--accent);
      font-weight: 800;
    }
    .card__meta .dot {
      opacity: 0.45;
      padding: 0 0.2rem;
    }
    .card__meta .when {
      font-variant-numeric: tabular-nums;
      direction: ltr;
      unicode-bidi: plaintext;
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
    @media (min-width: 720px) {
      .list {
        grid-template-columns: repeat(2, minmax(0, 1fr));
      }
    }
    @media (min-width: 1100px) {
      .list {
        grid-template-columns: repeat(3, minmax(0, 1fr));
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

  protected money(amount: number): string {
    return formatEgp(amount);
  }

  protected items(count: number): string {
    return itemsLabel(count);
  }

  protected when(o: DeliveryOrder): string {
    const iso =
      this.tab() === 'delivered' ? o.deliveredAt || o.createdAt : o.createdAt;
    return formatDateTime12(iso);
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
