import {
  ChangeDetectionStrategy,
  Component,
  input,
  output,
} from '@angular/core';

export type ConfirmTone = 'accent' | 'danger';

@Component({
  selector: 'app-confirm-dialog',
  template: `
    @if (open()) {
      <div class="overlay" (click)="onCancel()" role="presentation">
        <div
          class="dialog"
          dir="rtl"
          role="alertdialog"
          aria-modal="true"
          [attr.aria-labelledby]="titleId"
          [attr.aria-describedby]="descId"
          (click)="$event.stopPropagation()"
        >
          <h2 [id]="titleId">{{ title() }}</h2>
          @if (message()) {
            <p [id]="descId">{{ message() }}</p>
          }
          <div class="actions">
            <button
              type="button"
              class="btn ghost"
              (click)="onCancel()"
              [disabled]="busy()"
            >
              {{ cancelLabel() }}
            </button>
            <button
              type="button"
              class="btn primary"
              [attr.data-tone]="tone()"
              (click)="onConfirm()"
              [disabled]="busy()"
            >
              {{ busy() ? busyLabel() : confirmLabel() }}
            </button>
          </div>
        </div>
      </div>
    }
  `,
  styles: `
    .overlay {
      position: fixed;
      inset: 0;
      z-index: 100;
      display: grid;
      place-items: center;
      padding: 1rem;
      padding-bottom: calc(1rem + env(safe-area-inset-bottom, 0px));
      background: rgba(15, 23, 42, 0.55);
      backdrop-filter: blur(4px);
    }
    .dialog {
      width: min(100%, 22rem);
      background: var(--surface-elevated, var(--surface, #fff));
      border: 1px solid var(--border, #e2e8f0);
      border-radius: 1.1rem;
      padding: 1.25rem 1.3rem;
      box-shadow: 0 20px 50px rgba(15, 23, 42, 0.28);
    }
    h2 {
      margin: 0;
      font-size: 1.1rem;
      color: var(--ink, #0f172a);
    }
    p {
      margin: 0.55rem 0 0;
      color: var(--ink-muted, #64748b);
      font-size: 0.92rem;
      line-height: 1.55;
      font-weight: 600;
    }
    .actions {
      margin-top: 1.2rem;
      display: flex;
      justify-content: stretch;
      gap: 0.55rem;
    }
    .btn {
      flex: 1;
      min-height: 2.7rem;
      border: 0;
      border-radius: 0.8rem;
      padding: 0.55rem 0.9rem;
      font: inherit;
      font-weight: 800;
      cursor: pointer;
    }
    .btn:disabled {
      opacity: 0.6;
      cursor: not-allowed;
    }
    .ghost {
      background: var(--surface-muted, #f1f5f9);
      color: var(--ink, #0f172a);
      border: 1.5px solid var(--border, #e2e8f0);
    }
    .primary[data-tone='accent'] {
      background: var(--accent, #10b880);
      color: #fff;
    }
    .primary[data-tone='danger'] {
      background: #dc2626;
      color: #fff;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ConfirmDialog {
  private static nextId = 0;
  protected readonly titleId = `confirm-title-${ConfirmDialog.nextId}`;
  protected readonly descId = `confirm-desc-${ConfirmDialog.nextId++}`;

  readonly open = input(false);
  readonly title = input('تأكيد');
  readonly message = input('');
  readonly confirmLabel = input('تأكيد');
  readonly cancelLabel = input('إلغاء');
  readonly busyLabel = input('جارٍ التنفيذ…');
  readonly busy = input(false);
  readonly tone = input<ConfirmTone>('accent');

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();

  protected onConfirm(): void {
    if (this.busy()) return;
    this.confirmed.emit();
  }

  protected onCancel(): void {
    if (this.busy()) return;
    this.cancelled.emit();
  }
}
