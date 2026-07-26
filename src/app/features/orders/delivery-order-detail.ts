import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { CurrencyPipe, DatePipe } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import {
  DeliveryOrder,
  DeliveryOrdersApiService,
  ORDER_STATUS_LABEL,
} from '../../core/orders/delivery-orders-api.service';

@Component({
  selector: 'app-delivery-order-detail',
  imports: [CurrencyPipe, DatePipe, RouterLink],
  template: `
    <section class="page safe-area-page" dir="rtl">
      <a routerLink="/orders" class="back">← رجوع للطلبات</a>

      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
      @if (loading()) {
        <p class="muted">جارٍ التحميل…</p>
      } @else if (order(); as o) {
        <header>
          <div>
            <h1 dir="ltr">{{ o.orderNumber }}</h1>
            <p>{{ o.shopName }}</p>
          </div>
          <em [attr.data-status]="o.status">{{ statusLabel(o.status) }}</em>
        </header>

        <article class="summary">
          <div>
            <span>الإجمالي</span>
            <strong>{{ o.total | currency: 'EGP':'symbol-narrow':'1.2-2' }}</strong>
          </div>
          <div>
            <span>الدفع</span>
            <strong>{{ paymentLabel(o.paymentMethod) }}</strong>
          </div>
          @if (o.deliveryFee) {
            <div>
              <span>أجر التوصيل</span>
              <strong>{{ o.deliveryFee | currency: 'EGP':'symbol-narrow':'1.0-2' }}</strong>
            </div>
          }
          @if (o.createdAt) {
            <div>
              <span>تاريخ الطلب</span>
              <strong>{{ o.createdAt | date: 'dd/MM/yyyy HH:mm' }}</strong>
            </div>
          }
        </article>

        @if (o.notes) {
          <p class="notes">ملاحظة المتجر: {{ o.notes }}</p>
        }

        <section class="items">
          <h2>الأصناف</h2>
          <ul>
            @for (line of o.items; track $index) {
              <li>
                <div>
                  <strong>{{ line.title }}</strong>
                  @if (line.sku) {
                    <small dir="ltr">{{ line.sku }}</small>
                  }
                </div>
                <span>×{{ line.quantity }}</span>
                <em>{{ line.lineTotal | currency: 'EGP':'symbol-narrow':'1.0-2' }}</em>
              </li>
            }
          </ul>
        </section>

        @if (o.status !== 'DELIVERED') {
          <button
            type="button"
            class="deliver"
            [disabled]="busy()"
            (click)="confirmDeliver()"
          >
            {{ busy() ? 'جارٍ التأكيد…' : 'تأكيد التسليم' }}
          </button>
        } @else {
          <p class="done">تم تسليم هذا الطلب</p>
        }

        @if (actionError()) {
          <p class="err">{{ actionError() }}</p>
        }
      }
    </section>
  `,
  styles: `
    .page {
      display: grid;
      gap: 1rem;
      color: var(--ink);
      padding-bottom: 5rem;
    }
    .back {
      color: var(--ink-muted);
      text-decoration: none;
      font-weight: 700;
      font-size: 0.9rem;
    }
    header {
      display: flex;
      justify-content: space-between;
      gap: 0.75rem;
      align-items: start;
    }
    h1 {
      margin: 0;
      font-size: 1.35rem;
    }
    header p {
      margin: 0.25rem 0 0;
      color: var(--ink-muted);
      font-weight: 700;
    }
    header em {
      font-style: normal;
      font-size: 0.75rem;
      font-weight: 800;
      padding: 0.35rem 0.65rem;
      border-radius: 999px;
      background: var(--surface-muted);
      color: var(--ink-muted);
      white-space: nowrap;
    }
    header em[data-status='SHIPPED'] {
      background: color-mix(in srgb, var(--accent) 18%, transparent);
      color: var(--accent);
    }
    header em[data-status='DELIVERED'] {
      background: var(--chip-ok-bg, #dcfce7);
      color: var(--chip-ok-ink, #166534);
    }
    .summary {
      display: grid;
      grid-template-columns: repeat(2, minmax(0, 1fr));
      gap: 0.65rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 0.9rem;
    }
    .summary span {
      display: block;
      font-size: 0.72rem;
      color: var(--ink-muted);
      font-weight: 700;
    }
    .summary strong {
      font-size: 0.95rem;
    }
    .notes {
      margin: 0;
      background: #fff7ed;
      color: #9a3412;
      border: 1px solid #fdba74;
      border-radius: 0.85rem;
      padding: 0.75rem 0.9rem;
      font-weight: 600;
    }
    html[data-theme='dark'] .notes {
      background: rgba(154, 52, 18, 0.25);
      color: #fdba74;
      border-color: rgba(253, 186, 116, 0.35);
    }
    .items h2 {
      margin: 0 0 0.55rem;
      font-size: 1rem;
    }
    .items ul {
      list-style: none;
      margin: 0;
      padding: 0;
      display: grid;
      gap: 0.45rem;
    }
    .items li {
      display: grid;
      grid-template-columns: 1fr auto auto;
      gap: 0.65rem;
      align-items: center;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.85rem;
      padding: 0.75rem 0.85rem;
    }
    .items small {
      display: block;
      color: var(--ink-muted);
      margin-top: 0.15rem;
    }
    .items em {
      font-style: normal;
      font-weight: 800;
    }
    .deliver {
      position: sticky;
      bottom: calc(4.5rem + env(safe-area-inset-bottom, 0px));
      min-height: 3rem;
      border: 0;
      border-radius: 0.9rem;
      background: var(--accent);
      color: #fff;
      font: inherit;
      font-weight: 800;
      font-size: 1.05rem;
      cursor: pointer;
      box-shadow: 0 8px 24px color-mix(in srgb, var(--accent) 35%, transparent);
    }
    .deliver:disabled {
      opacity: 0.65;
    }
    .done {
      text-align: center;
      font-weight: 800;
      color: var(--chip-ok-ink, #166534);
      background: var(--chip-ok-bg, #dcfce7);
      border-radius: 0.85rem;
      padding: 0.9rem;
    }
    .err {
      background: var(--danger-bg);
      color: var(--danger);
      padding: 0.75rem;
      border-radius: 0.75rem;
    }
    .muted {
      color: var(--ink-soft);
      text-align: center;
    }
    @media (min-width: 900px) {
      .deliver {
        position: static;
        max-width: 20rem;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeliveryOrderDetailPage implements OnInit {
  private readonly api = inject(DeliveryOrdersApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly router = inject(Router);

  protected readonly order = signal<DeliveryOrder | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal<string | null>(null);
  protected readonly actionError = signal<string | null>(null);
  protected readonly busy = signal(false);

  ngOnInit(): void {
    const id = this.route.snapshot.paramMap.get('id');
    if (!id) {
      void this.router.navigateByUrl('/orders');
      return;
    }
    this.api.get(id).subscribe({
      next: (o) => {
        this.order.set(o);
        this.loading.set(false);
      },
      error: () => {
        this.loading.set(false);
        this.error.set('تعذر تحميل الطلب');
      },
    });
  }

  protected statusLabel(status: DeliveryOrder['status']): string {
    return ORDER_STATUS_LABEL[status] ?? status;
  }

  protected paymentLabel(method: string): string {
    if (method === 'CASH_ON_DELIVERY') return 'دفع عند الاستلام';
    if (method === 'CREDIT') return 'آجل / رصيد';
    return method || '—';
  }

  protected confirmDeliver(): void {
    const o = this.order();
    if (!o || this.busy()) return;
    if (!confirm(`تأكيد تسليم الطلب ${o.orderNumber}؟`)) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.api.markDelivered(o.id).subscribe({
      next: (updated) => {
        this.order.set(updated);
        this.busy.set(false);
      },
      error: (err: { error?: { message?: string } }) => {
        this.busy.set(false);
        this.actionError.set(err.error?.message || 'تعذر تأكيد التسليم');
      },
    });
  }
}
