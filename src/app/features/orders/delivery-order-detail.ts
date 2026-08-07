import {
  ChangeDetectionStrategy,
  Component,
  OnInit,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { compressImageForUpload } from '../../core/media/compress-image';
import { resolveMediaUrl } from '../../core/media/media-url';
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

type PendingAction = 'ship' | 'deliver' | 'replace-photo' | null;

@Component({
  selector: 'app-delivery-order-detail',
  imports: [RouterLink, ConfirmDialog],
  template: `
    <section class="page safe-area-page" dir="rtl">
      <a routerLink="/orders" class="back">→ رجوع للطلبات</a>

      @if (error()) {
        <p class="err">{{ error() }}</p>
      }
      @if (loading()) {
        <p class="muted">جارٍ التحميل…</p>
      } @else if (order(); as o) {
        <header class="hero">
          <div class="hero__row">
            <strong class="order-no" dir="ltr">{{ o.orderNumber }}</strong>
            <em [attr.data-status]="o.status">{{ statusLabel(o.status) }}</em>
          </div>
          <h1>{{ o.shopName }}</h1>
        </header>

        <article class="panel">
          <div class="row">
            <span>الإجمالي</span>
            <strong>{{ money(o.total) }}</strong>
          </div>
          <div class="row">
            <span>الدفع</span>
            <strong>{{ paymentLabel(o.paymentMethod) }}</strong>
          </div>
          @if (o.deliveryFee) {
            <div class="row">
              <span>أجر التوصيل</span>
              <strong>{{ money(o.deliveryFee) }}</strong>
            </div>
          }
          @if (o.createdAt) {
            <div class="row">
              <span>تاريخ الطلب</span>
              <strong>{{ whenFull(o.createdAt) }}</strong>
            </div>
          }
        </article>

        @if (o.shopAddress || o.shopCity || hasShopCoords(o) || mapsUrl(o)) {
          <section class="panel loc">
            <div class="loc__head">
              <h2>موقع المتجر</h2>
              @if (mapsUrl(o); as url) {
                <a class="maps" [href]="url" target="_blank" rel="noopener noreferrer">
                  فتح في الخرائط
                </a>
              }
            </div>
            @if (o.shopCity) {
              <p class="row">
                <span>المدينة</span>
                <strong>{{ o.shopCity }}</strong>
              </p>
            }
            @if (o.shopAddress) {
              <p class="addr">{{ o.shopAddress }}</p>
            }
            @if (!o.shopCity && !o.shopAddress && mapsUrl(o)) {
              <p class="hint">اضغط لفتح موقع المتجر في الخرائط</p>
            }
          </section>
        }

        @if (o.notes) {
          <p class="notes">ملاحظة المتجر: {{ o.notes }}</p>
        }

        <section class="items">
          <h2>الأصناف <small>({{ o.items.length }})</small></h2>
          <ul class="panel items__list">
            @for (line of o.items; track $index) {
              <li>
                <div class="item__main">
                  <strong>{{ line.title }}</strong>
                  @if (line.sku) {
                    <small dir="ltr">{{ line.sku }}</small>
                  }
                </div>
                <div class="item__meta">
                  <span>×{{ line.quantity }}</span>
                  <em>{{ money(line.lineTotal) }}</em>
                </div>
              </li>
            }
          </ul>
        </section>

        @if (o.status === 'SHIPPED') {
          <section class="panel photo-box">
            <h2 class="photo-box__title">صورة إثبات التسليم <em>*</em></h2>
            <label class="photo-pick" [class.photo-pick--filled]="!!photoPreview()">
              <input
                type="file"
                accept="image/*"
                capture="environment"
                (change)="onPhotoSelected($event)"
              />
              @if (photoPreview(); as src) {
                <img class="photo-pick__thumb" [src]="src" alt="معاينة صورة التسليم" />
                <span class="photo-pick__meta">
                  <strong>{{ photoFile()?.name || 'صورة التسليم' }}</strong>
                  <small>اضغط لتغيير الصورة</small>
                </span>
              } @else {
                <span class="photo-pick__icon" aria-hidden="true">
                  <svg viewBox="0 0 24 24" fill="none">
                    <path
                      d="M4 8.5A2.5 2.5 0 016.5 6h1.1l.7-1.4A1.5 1.5 0 019.6 3.8h4.8a1.5 1.5 0 011.3.8L16.4 6h1.1A2.5 2.5 0 0120 8.5v9A2.5 2.5 0 0117.5 20h-11A2.5 2.5 0 014 17.5v-9z"
                      stroke="currentColor"
                      stroke-width="1.6"
                    />
                    <circle cx="12" cy="13" r="3.2" stroke="currentColor" stroke-width="1.6" />
                  </svg>
                </span>
                <span class="photo-pick__meta">
                  <strong>التقط أو اختر صورة</strong>
                  <small>صورة واضحة لمكان التسليم</small>
                </span>
              }
            </label>
            @if (photoPreview(); as src) {
              <img class="preview" [src]="src" alt="معاينة صورة التسليم" />
            }
          </section>
        }

        @if (o.status === 'DELIVERED') {
          <p class="done">تم تسليم هذا الطلب</p>
          @if (showStoredPhoto(o)) {
            <img
              class="preview"
              [src]="photoUrl(o)"
              alt="صورة التسليم"
              (error)="onStoredPhotoError()"
            />
          } @else {
            <p class="photo-missing">
              صورة التسليم غير متاحة (نسخة قديمة من السيرفر). أعد رفع صورة إثبات.
            </p>
            <section class="panel photo-box">
              <h2 class="photo-box__title">إعادة رفع صورة التسليم <em>*</em></h2>
              <label class="photo-pick" [class.photo-pick--filled]="!!photoPreview()">
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  (change)="onPhotoSelected($event)"
                />
                @if (photoPreview(); as src) {
                  <img class="photo-pick__thumb" [src]="src" alt="معاينة صورة التسليم" />
                  <span class="photo-pick__meta">
                    <strong>{{ photoFile()?.name || 'صورة التسليم' }}</strong>
                    <small>اضغط لتغيير الصورة</small>
                  </span>
                } @else {
                  <span class="photo-pick__icon" aria-hidden="true">
                    <svg viewBox="0 0 24 24" fill="none">
                      <path
                        d="M4 8.5A2.5 2.5 0 016.5 6h1.1l.7-1.4A1.5 1.5 0 019.6 3.8h4.8a1.5 1.5 0 011.3.8L16.4 6h1.1A2.5 2.5 0 0120 8.5v9A2.5 2.5 0 0117.5 20h-11A2.5 2.5 0 014 17.5v-9z"
                        stroke="currentColor"
                        stroke-width="1.6"
                      />
                      <circle cx="12" cy="13" r="3.2" stroke="currentColor" stroke-width="1.6" />
                    </svg>
                  </span>
                  <span class="photo-pick__meta">
                    <strong>التقط أو اختر صورة</strong>
                    <small>ستُحفظ بشكل دائم هذه المرة</small>
                  </span>
                }
              </label>
              @if (photoPreview(); as src) {
                <img class="preview" [src]="src" alt="معاينة صورة التسليم" />
              }
            </section>
            <div class="actions actions--static">
              <button
                type="button"
                class="cta deliver"
                [disabled]="busy() || !photoFile()"
                (click)="confirmReplacePhoto()"
              >
                {{ busy() ? 'جارٍ الرفع…' : 'حفظ صورة التسليم' }}
              </button>
            </div>
          }
        }

        @if (actionError()) {
          <p class="err">{{ actionError() }}</p>
        }

        @if (o.status === 'RECEIVED' || o.status === 'SHIPPED') {
          <div class="actions">
            @if (o.status === 'RECEIVED') {
              <button
                type="button"
                class="cta ship"
                [disabled]="busy()"
                (click)="confirmShip()"
              >
                {{ busy() ? 'جارٍ التحديث…' : 'بدء الشحن' }}
              </button>
            }
            @if (o.status === 'SHIPPED') {
              <button
                type="button"
                class="cta deliver"
                [disabled]="busy() || !photoFile()"
                (click)="confirmDeliver()"
              >
                {{ busy() ? 'جارٍ التأكيد…' : 'تأكيد التسليم بالصورة' }}
              </button>
            }
          </div>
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
      gap: 0.75rem;
      color: var(--ink);
      width: min(100%, 28rem);
      margin-inline: auto;
      padding-bottom: calc(5.5rem + env(safe-area-inset-bottom, 0px));
    }
    .back {
      color: var(--ink-muted);
      text-decoration: none;
      font-weight: 700;
      font-size: 0.85rem;
      width: fit-content;
    }
    .hero {
      display: grid;
      gap: 0.3rem;
    }
    .hero__row {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.65rem;
    }
    .order-no {
      font-size: 0.8rem;
      font-weight: 800;
      letter-spacing: 0.02em;
      color: var(--ink-muted);
    }
    .hero h1 {
      margin: 0;
      font-size: 1.2rem;
      line-height: 1.3;
      font-weight: 800;
    }
    .hero em {
      flex-shrink: 0;
      font-style: normal;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 0.28rem 0.65rem;
      border-radius: 999px;
      background: var(--surface-muted);
      color: var(--ink-muted);
      white-space: nowrap;
    }
    .hero em[data-status='RECEIVED'] {
      background: color-mix(in srgb, #64748b 18%, transparent);
    }
    .hero em[data-status='SHIPPED'] {
      background: color-mix(in srgb, var(--accent) 18%, transparent);
      color: var(--accent);
    }
    .hero em[data-status='DELIVERED'] {
      background: var(--chip-ok-bg, #dcfce7);
      color: var(--chip-ok-ink, #166534);
    }
    .panel {
      background: var(--surface);
      border: 1px solid var(--border);
      border-radius: 0.95rem;
      padding: 0.1rem 0.95rem;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: baseline;
      gap: 0.75rem;
      padding: 0.65rem 0;
      margin: 0;
      border-bottom: 1px solid var(--border);
    }
    .row:last-child {
      border-bottom: 0;
    }
    .row span {
      color: var(--ink-muted);
      font-size: 0.8rem;
      font-weight: 700;
      flex-shrink: 0;
    }
    .row strong {
      font-size: 0.9rem;
      font-weight: 800;
      text-align: end;
      line-height: 1.35;
    }
    .loc {
      display: grid;
      gap: 0;
      padding-bottom: 0.75rem;
    }
    .loc__head {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 0.65rem;
      padding: 0.7rem 0 0.2rem;
    }
    .loc h2 {
      margin: 0;
      font-size: 0.92rem;
    }
    .addr {
      margin: 0.2rem 0 0;
      color: var(--ink);
      font-weight: 600;
      line-height: 1.45;
      font-size: 0.9rem;
    }
    .hint {
      margin: 0.25rem 0 0;
      color: var(--ink-muted);
      font-size: 0.82rem;
      font-weight: 600;
    }
    .maps {
      display: inline-flex;
      align-items: center;
      justify-content: center;
      min-height: 2rem;
      padding: 0 0.7rem;
      border-radius: 0.6rem;
      background: #1a73e8;
      color: #fff;
      text-decoration: none;
      font-weight: 800;
      font-size: 0.78rem;
      white-space: nowrap;
      flex-shrink: 0;
    }
    .notes {
      margin: 0;
      background: #fff7ed;
      color: #9a3412;
      border: 1px solid #fdba74;
      border-radius: 0.85rem;
      padding: 0.7rem 0.85rem;
      font-weight: 600;
      font-size: 0.88rem;
      line-height: 1.45;
    }
    html[data-theme='dark'] .notes {
      background: rgba(154, 52, 18, 0.25);
      color: #fdba74;
      border-color: rgba(253, 186, 116, 0.35);
    }
    .items {
      display: grid;
      gap: 0.4rem;
    }
    .items h2 {
      margin: 0;
      font-size: 0.92rem;
      display: flex;
      align-items: baseline;
      gap: 0.3rem;
    }
    .items h2 small {
      color: var(--ink-muted);
      font-weight: 700;
      font-size: 0.78rem;
    }
    .items__list {
      list-style: none;
      margin: 0;
      padding: 0.05rem 0.85rem;
      display: grid;
    }
    .items li {
      display: flex;
      justify-content: space-between;
      align-items: start;
      gap: 0.75rem;
      padding: 0.7rem 0;
      border-bottom: 1px solid var(--border);
    }
    .items li:last-child {
      border-bottom: 0;
    }
    .item__main {
      min-width: 0;
    }
    .item__main strong {
      display: block;
      font-size: 0.9rem;
      line-height: 1.35;
    }
    .item__main small {
      display: block;
      color: var(--ink-muted);
      margin-top: 0.15rem;
      font-size: 0.72rem;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .item__meta {
      display: grid;
      justify-items: end;
      gap: 0.15rem;
      flex-shrink: 0;
    }
    .item__meta span {
      color: var(--ink-muted);
      font-weight: 700;
      font-size: 0.78rem;
    }
    .item__meta em {
      font-style: normal;
      font-weight: 800;
      font-size: 0.88rem;
      white-space: nowrap;
    }
    .photo-box {
      display: grid;
      gap: 0.65rem;
      padding: 0.9rem;
    }
    .photo-box__title {
      margin: 0;
      font-size: 0.9rem;
      font-weight: 800;
    }
    .photo-box__title em {
      font-style: normal;
      color: var(--danger);
    }
    .photo-pick {
      position: relative;
      display: flex;
      align-items: center;
      gap: 0.85rem;
      min-height: 5.25rem;
      padding: 0.85rem 1rem;
      border: 1.5px dashed color-mix(in srgb, var(--accent) 45%, var(--border));
      border-radius: 0.9rem;
      background: var(--accent-soft);
      cursor: pointer;
      transition:
        border-color 0.15s ease,
        background 0.15s ease,
        box-shadow 0.15s ease;
    }
    .photo-pick:hover {
      border-color: var(--accent);
      background: color-mix(in srgb, var(--accent-soft) 70%, var(--surface));
    }
    .photo-pick:focus-within {
      outline: none;
      border-style: solid;
      box-shadow: 0 0 0 3px color-mix(in srgb, var(--accent) 22%, transparent);
    }
    .photo-pick--filled {
      border-style: solid;
      border-color: var(--border);
      background: var(--surface);
    }
    .photo-pick input {
      position: absolute;
      inset: 0;
      opacity: 0;
      cursor: pointer;
      font-size: 0;
    }
    .photo-pick__icon {
      flex-shrink: 0;
      display: grid;
      place-items: center;
      width: 2.85rem;
      height: 2.85rem;
      border-radius: 0.85rem;
      background: var(--surface);
      color: var(--accent);
      border: 1px solid color-mix(in srgb, var(--accent) 30%, var(--border));
    }
    .photo-pick__icon svg {
      width: 1.35rem;
      height: 1.35rem;
    }
    .photo-pick__thumb {
      flex-shrink: 0;
      width: 3.5rem;
      height: 3.5rem;
      object-fit: cover;
      border-radius: 0.7rem;
      border: 1px solid var(--border);
      background: var(--surface-muted);
    }
    .photo-pick__meta {
      display: grid;
      gap: 0.15rem;
      min-width: 0;
    }
    .photo-pick__meta strong {
      font-size: 0.92rem;
      font-weight: 800;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }
    .photo-pick__meta small {
      color: var(--ink-muted);
      font-size: 0.78rem;
      font-weight: 600;
    }
    .preview {
      width: 100%;
      max-height: 14rem;
      object-fit: cover;
      border-radius: 0.75rem;
      border: 1px solid var(--border);
    }
    .actions {
      position: fixed;
      inset-inline: 0;
      bottom: 0;
      z-index: 20;
      padding: 0.7rem var(--page-pad-x, 1rem)
        calc(0.7rem + 4.25rem + env(safe-area-inset-bottom, 0px));
      background: linear-gradient(
        to top,
        var(--canvas) 55%,
        color-mix(in srgb, var(--canvas) 70%, transparent)
      );
      pointer-events: none;
    }
    .cta {
      pointer-events: auto;
      display: block;
      width: min(100%, 28rem);
      margin-inline: auto;
      min-height: 2.75rem;
      border: 0;
      border-radius: 0.8rem;
      background: var(--accent);
      color: #fff;
      font: inherit;
      font-weight: 800;
      font-size: 0.98rem;
      cursor: pointer;
      box-shadow: 0 8px 22px color-mix(in srgb, var(--accent) 28%, transparent);
    }
    .cta.ship {
      background: #0f766e;
    }
    .cta:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .done {
      text-align: center;
      font-weight: 800;
      color: var(--chip-ok-ink, #166534);
      background: var(--chip-ok-bg, #dcfce7);
      border-radius: 0.85rem;
      padding: 0.8rem;
      margin: 0;
    }
    .photo-missing {
      margin: 0;
      padding: 0.75rem 0.9rem;
      border-radius: 0.85rem;
      background: var(--danger-bg);
      color: var(--danger);
      font-weight: 700;
      font-size: 0.88rem;
      line-height: 1.45;
    }
    .actions--static {
      position: static;
      padding: 0;
      background: transparent;
      pointer-events: auto;
    }
    .actions--static .cta {
      width: 100%;
    }
    .err {
      margin: 0;
      background: var(--danger-bg);
      color: var(--danger);
      padding: 0.7rem 0.85rem;
      border-radius: 0.75rem;
      font-weight: 600;
    }
    .muted {
      color: var(--ink-soft);
      text-align: center;
    }
    @media (min-width: 900px) {
      .actions {
        position: static;
        padding: 0.15rem 0 0;
        background: transparent;
        pointer-events: auto;
      }
      .page {
        padding-bottom: 1.5rem;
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
  protected readonly storedPhotoBroken = signal(false);

  protected pendingTitle(): string {
    if (this.pendingAction() === 'replace-photo') return 'حفظ صورة التسليم';
    return this.pendingAction() === 'deliver' ? 'تأكيد التسليم' : 'تأكيد الشحن';
  }

  protected pendingMessage(): string {
    const o = this.order();
    if (!o) return '';
    if (this.pendingAction() === 'replace-photo') {
      return `حفظ صورة إثبات التسليم للطلب ${o.orderNumber}؟`;
    }
    if (this.pendingAction() === 'deliver') {
      return `تأكيد تسليم الطلب ${o.orderNumber} مع الصورة؟`;
    }
    return `تأكيد شحن الطلب ${o.orderNumber}؟`;
  }

  protected pendingConfirmLabel(): string {
    if (this.pendingAction() === 'replace-photo') return 'حفظ الصورة';
    return this.pendingAction() === 'deliver' ? 'تأكيد التسليم' : 'بدء الشحن';
  }

  protected pendingBusyLabel(): string {
    if (this.pendingAction() === 'replace-photo') return 'جارٍ الرفع…';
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
        this.storedPhotoBroken.set(this.isLikelyLostDiskPhoto(o.deliveryPhotoUrl));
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

  protected photoUrl(o: DeliveryOrder): string {
    return resolveMediaUrl(o.deliveryPhotoUrl);
  }

  /** Hide broken legacy /uploads proofs that never survived Vercel /tmp. */
  protected showStoredPhoto(o: DeliveryOrder): boolean {
    const url = this.photoUrl(o);
    if (!url || this.storedPhotoBroken()) return false;
    return true;
  }

  protected onStoredPhotoError(): void {
    this.storedPhotoBroken.set(true);
  }

  /** Old deliveries stored a path under /uploads — those files are gone on Vercel. */
  private isLikelyLostDiskPhoto(url?: string | null): boolean {
    const value = (url || '').trim();
    if (!value || value.startsWith('data:')) return false;
    return /delivery-proof-/i.test(value) && /\/uploads\//i.test(value);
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

  protected confirmReplacePhoto(): void {
    const o = this.order();
    const file = this.photoFile();
    if (!o || !file || this.busy()) return;
    this.pendingAction.set('replace-photo');
  }

  protected onConfirmAction(): void {
    const action = this.pendingAction();
    if (action === 'ship') {
      this.runShip();
      return;
    }
    if (action === 'deliver') {
      void this.runDeliver();
      return;
    }
    if (action === 'replace-photo') {
      void this.runReplacePhoto();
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
          this.storedPhotoBroken.set(false);
          this.busy.set(false);
          this.pendingAction.set(null);
          this.photoFile.set(null);
          if (this.photoPreview()) URL.revokeObjectURL(this.photoPreview()!);
          this.photoPreview.set(null);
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

  private async runReplacePhoto(): Promise<void> {
    const o = this.order();
    const file = this.photoFile();
    if (!o || !file || this.busy()) return;
    this.busy.set(true);
    this.actionError.set(null);
    try {
      const compressed = await compressImageForUpload(file);
      this.api.updateDeliveryPhoto(o.id, compressed).subscribe({
        next: (updated) => {
          this.order.set(updated);
          this.storedPhotoBroken.set(false);
          this.busy.set(false);
          this.pendingAction.set(null);
          this.photoFile.set(null);
          if (this.photoPreview()) URL.revokeObjectURL(this.photoPreview()!);
          this.photoPreview.set(null);
        },
        error: (err: { error?: { message?: string } }) => {
          this.busy.set(false);
          this.pendingAction.set(null);
          this.actionError.set(err.error?.message || 'تعذر حفظ صورة التسليم');
        },
      });
    } catch {
      this.busy.set(false);
      this.pendingAction.set(null);
      this.actionError.set('تعذر تجهيز الصورة');
    }
  }
}
