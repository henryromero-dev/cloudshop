import { ChangeDetectionStrategy, Component, effect, inject, untracked } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { NotificationService } from '../../shared/services/notification.service';
import { FooterComponent } from '../footer/footer.component';
import { NavbarComponent } from '../navbar/navbar.component';

@Component({
  selector: 'cs-public-layout',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterOutlet, TranslocoPipe, NavbarComponent, FooterComponent],
  templateUrl: './public-layout.component.html',
  styleUrl: './public-layout.component.scss',
})
export class PublicLayoutComponent {
  constructor() {
    const cart = inject(CartStore);
    const notifications = inject(NotificationService);
    // The store drops lines that were retired or sold out: tell the customer instead of letting items vanish silently.
    effect(() => {
      if (cart.adjustments() > 0) {
        untracked(() => notifications.error('public.cart.adjusted'));
      }
    });
  }
}
