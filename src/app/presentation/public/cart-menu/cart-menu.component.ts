import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatBadgeModule } from '@angular/material/badge';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { CartLine } from '../../../core/model/sales.model';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';
import { CartDrawerComponent } from '../cart-drawer/cart-drawer.component';

const PREVIEW_LIMIT = 4;

@Component({
  selector: 'cs-cart-menu',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatBadgeModule, MatButtonModule, MatIconModule, LocalizedCurrencyPipe, TranslocoPipe],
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

  public openDrawer(): void {
    this.dialog.open(CartDrawerComponent, {
      position: { top: '0', right: '0' },
      height: '100vh',
      width: '440px',
      maxWidth: '100vw',
      panelClass: 'cart-drawer-panel',
      enterAnimationDuration: 0,
      exitAnimationDuration: 0,
    });
  }
}
