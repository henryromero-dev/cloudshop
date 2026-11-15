import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { CartLine } from '../../../core/model/sales.model';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { openCartDrawer } from '../cart-drawer/open-cart-drawer';

const PREVIEW_LIMIT = 4;

@Component({
  selector: 'cs-cart-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatBadgeModule, MatButtonModule, MatIconModule, RouterLink, LocalizedCurrencyPipe, TranslocoPipe],
  templateUrl: './cart-menu.component.html',
  styleUrl: './cart-menu.component.scss',
})
export class CartMenuComponent {
  private readonly cart = inject(CartStore);
  private readonly dialog = inject(MatDialog);

  public readonly lang = inject(LanguageService).active;
  public readonly count = this.cart.count;
  public readonly total = this.cart.total;

  public readonly preview = computed<CartLine[]>(() => this.cart.lines().slice(0, PREVIEW_LIMIT));
  public readonly hiddenCount = computed(() => Math.max(0, this.cart.lines().length - PREVIEW_LIMIT));
  public readonly isEmpty = computed(() => this.cart.lines().length === 0);
  public readonly dismissed = signal(false);

  public openDrawer(): void {
    openCartDrawer(this.dialog);
  }
}
