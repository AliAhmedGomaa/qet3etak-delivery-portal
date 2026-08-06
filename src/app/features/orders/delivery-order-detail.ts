import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { compressImageForUpload } from '../../core/media/compress-image';
import {
  formatDateTime12Full,
  formatEgp,
} from '../../core/format';
import {
  DeliveryOrder,
  DeliveryOrdersApiService,
  ORDER_STATUS_LABEL,
} from '../../core/orders/delivery-orders-api.service';
import { ConfirmDialog } from '../../shared/confirm-dialog/confirm-dialog';

type PendingAction = 'ship' | 'deliver' | null;

@Component({
  selector: 'app-delivery-order-detail',
  imports: [RouterLink, ConfirmDialog],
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
            <strong>{{ money(o.total) }}</strong>
          </div>
          <div>
            <span>الدفع</span>
            <strong>{{ paymentLabel(o.paymentMethod) }}</strong>
          </div>
          @if (o.deliveryFee) {
            <div>
              <span>أجر التوصيل</span>
              <strong>{{ money(o.deliveryFee) }}</strong>
            </div>
          }
          @if (o.createdAt) {
            <div>
              <span>تاريخ الطلب</span>
              <strong>{{ whenFull(o.createdAt) }}</strong>
            </div>
          }
        </article>

        @if (o.shopAddress || o.shopCity || hasShopCoords(o)) {
          <section class="shop-loc">
            <h2>موقع المتجر</h2>
            @if (o.shopCity) {
              <p><span>المدينة</span> {{ o.shopCity }}</p>
            }
            @if (o.shopAddress) {
              <p><span>العنوان</span> {{ o.shopAddress }}</p>
            }
            @if (mapsUrl(o); as url) {
              <a class="maps" [href]="url" target="_blank" rel="noopener noreferrer">
                فتح في الخرائط
              </a>
            }
          </section>
        }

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
                <em>{{ money(line.lineTotal) }}</em>
              </li>
            }
          </ul>
        </section>

        @if (o.status === 'RECEIVED') {
          <button
            type="button"
            class="ship"
            [disabled]="busy()"
            (click)="confirmShip()"
          >
            {{ busy() ? 'جارٍ التحديث…' : 'بدء الشحن' }}
          </button>
        }

        @if (o.status === 'SHIPPED') {
          <label class="photo">
            <span>صورة إثبات التسليم (مطلوبة)</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              (change)="onPhotoSelected($event)"
            />
          </label>
          @if (photoPreview()) {
            <img class="preview" [src]="photoPreview()!" alt="معاينة صورة التسليم" />
          }
          <button
            type="button"
            class="deliver"
            [disabled]="busy() || !photoFile()"
            (click)="confirmDeliver()"
          >
            {{ busy() ? 'جارٍ التأكيد…' : 'تأكيد التسليم بالصورة' }}
          </button>
        }

        @if (o.status === 'DELIVERED') {
          <p class="done">تم تسليم هذا الطلب</p>
          @if (o.deliveryPhotoUrl) {
            <img class="preview" [src]="o.deliveryPhotoUrl" alt="صورة التسليم" />
          }
        }

        @if (actionError()) {
          <p class="err">{{ actionError() }}</p>
        }
      }

      <app-confirm-dialog
        [open]="!!pendingAction()"
        [title]="pendingTitle()"
        [message]="pendingMessage()"
        [confirmLabel]="pendingConfirmLabel()"
        [busyLabel]="pendingBusyLabel()"
        [busy]="busy()"
        (confirmed)="onConfirmAction()"
        (cancelled)="cancelPending()"
      />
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
    .shop-loc {
      display: grid;
      gap: 0.45rem;
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 1rem;
      padding: 0.9rem;
    }
    .shop-loc h2 {
      margin: 0;
      font-size: 1rem;
    }
    .shop-loc p {
      margin: 0;
      font-weight: 600;
      line-height: 1.45;
    }
    .shop-loc span {
      display: inline-block;
      min-width: 3.5rem;
      color: var(--ink-muted);
      font-size: 0.78rem;
      font-weight: 700;
      margin-inline-end: 0.35rem;
    }
    .maps {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2.65rem;
      margin-top: 0.25rem;
      border-radius: 0.75rem;
      background: #1a73e8;
      color: #fff;
      text-decoration: none;
      font-weight: 800;
      font-size: 0.95rem;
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
    .photo {
      display: grid;
      gap: 0.45rem;
      font-weight: 700;
      font-size: 0.9rem;
    }
    .photo input {
      font: inherit;
    }
    .preview {
      width: 100%;
      max-height: 16rem;
      object-fit: cover;
      border-radius: 0.85rem;
      border: 1px solid var(--border);
    }
    .ship,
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
    .ship {
      background: #0f766e;
    }
    .ship:disabled,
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
      .ship,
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
  protected readonly photoFile = signal<File | null>(null);
  protected readonly photoPreview = signal<string | null>(null);
  protected readonly pendingAction = signal<PendingAction>(null);

  protected pendingTitle(): string {
    return this.pendingAction() === 'deliver' ? 'تأكيد التسليم' : 'تأكيد الشحن';
  }

  protected pendingMessage(): string {
    const o = this.order();
    if (!o) return '';
    if (this.pendingAction() === 'deliver') {
      return `تأكيد تسليم الطلب ${o.orderNumber} مع الصورة؟`;
    }
    return `تأكيد شحن الطلب ${o.orderNumber}؟`;
  }

  protected pendingConfirmLabel(): string {
    return this.pendingAction() === 'deliver' ? 'تأكيد التسليم' : 'بدء الشحن';
  }

  protected pendingBusyLabel(): string {
    return this.pendingAction() === 'deliver' ? 'جارٍ التأكيد…' : 'جارٍ التحديث…';
  }

  protected cancelPending(): void {
    if (this.busy()) return;
    this.pendingAction.set(null);
  }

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

  protected money(amount: number): string {
    return formatEgp(amount);
  }

  protected whenFull(iso: string): string {
    return formatDateTime12Full(iso);
  }

  protected hasShopCoords(o: DeliveryOrder): boolean {
    return (
      o.shopLocationLat != null &&
      o.shopLocationLng != null &&
      Number.isFinite(o.shopLocationLat) &&
      Number.isFinite(o.shopLocationLng)
    );
  }

  /** Prefer lat/lng navigation; fall back to address search. */
  protected mapsUrl(o: DeliveryOrder): string | null {
    if (this.hasShopCoords(o)) {
      return `https://www.google.com/maps/dir/?api=1&destination=${o.shopLocationLat},${o.shopLocationLng}`;
    }
    const parts = [o.shopName, o.shopAddress, o.shopCity]
      .map((x) => (x || '').trim())
      .filter(Boolean);
    if (!parts.length) return null;
    return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(parts.join(', '))}`;
  }

  protected onPhotoSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0] ?? null;
    this.photoFile.set(file);
    if (this.photoPreview()) URL.revokeObjectURL(this.photoPreview()!);
    this.photoPreview.set(file ? URL.createObjectURL(file) : null);
  }

  protected confirmShip(): void {
    const o = this.order();
    if (!o || this.busy()) return;
    this.pendingAction.set('ship');
  }

  protected confirmDeliver(): void {
    const o = this.order();
    const file = this.photoFile();
    if (!o || !file || this.busy()) return;
    this.pendingAction.set('deliver');
  }

  protected onConfirmAction(): void {
    const action = this.pendingAction();
    if (action === 'ship') {
      this.runShip();
      return;
    }
    if (action === 'deliver') {
      void this.runDeliver();
    }
  }

  private runShip(): void {
    const o = this.order();
    if (!o || this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    this.api.markShipped(o.id).subscribe({
      next: (updated) => {
        this.order.set(updated);
        this.busy.set(false);
        this.pendingAction.set(null);
      },
      error: (err: { error?: { message?: string } }) => {
        this.busy.set(false);
        this.pendingAction.set(null);
        this.actionError.set(err.error?.message || 'تعذر تحديث حالة الشحن');
      },
    });
  }

  private async runDeliver(): Promise<void> {
    const o = this.order();
    const file = this.photoFile();
    if (!o || !file || this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    try {
      const compressed = await compressImageForUpload(file);
      this.api.markDelivered(o.id, compressed).subscribe({
        next: (updated) => {
          this.order.set(updated);
          this.busy.set(false);
          this.pendingAction.set(null);
          this.photoFile.set(null);
        },
        error: (err: { error?: { message?: string } }) => {
          this.busy.set(false);
          this.pendingAction.set(null);
          this.actionError.set(err.error?.message || 'تعذر تأكيد التسليم');
        },
      });
    } catch {
      this.busy.set(false);
      this.pendingAction.set(null);
      this.actionError.set('تعذر تجهيز الصورة');
    }
  }
}
