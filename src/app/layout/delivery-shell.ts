import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  inject,
} from '@angular/core';
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '../core/auth/auth.service';
import { BrandingService } from '../core/branding/branding.service';
import { ThemeService } from '../core/theme/theme.service';
import { PushNotificationService } from '../core/push/push-notification.service';
import { InstallAppBanner } from '../shared/install-app-banner/install-app-banner';

@Component({
  selector: 'app-delivery-shell',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, InstallAppBanner],
  templateUrl: './delivery-shell.html',
  styleUrl: './delivery-shell.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class DeliveryShell {
  protected readonly auth = inject(AuthService);
  protected readonly branding = inject(BrandingService);
  protected readonly theme = inject(ThemeService);
  protected readonly push = inject(PushNotificationService);
  private readonly router = inject(Router);

  constructor() {
    afterNextRender(() => {
      this.auth.refreshMe().subscribe({
        next: () => {
          if (!this.auth.isActive()) {
            void this.router.navigateByUrl('/inactive');
            return;
          }
          void this.push.ensureEnabled();
        },
        error: () => void this.push.ensureEnabled(),
      });
    });
  }
}
