import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialogModule } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CartStore } from '../../../application/state/cart.store';
import { CartLine } from '../../../core/model/sales.model';
import { LocalizedCurrencyPipe } from '../../shared/pipes/localized-currency.pipe';
import { LanguageService } from '../../shared/services/language.service';

interface CartDrawerLine {
  line: CartLine;
  lineTotal: number;
}

@Component({
  selector: 'cs-cart-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    RouterLink,
    MatButtonModule,
    MatDialogModule,
    MatIconModule,
    LocalizedCurrencyPipe,
    TranslocoPipe,
  ],
  templateUrl: './cart-drawer.component.html',
  styleUrl: './cart-drawer.component.scss',
})
export class CartDrawerComponent {
  private readonly cart = inject(CartStore);

  public readonly lang = inject(LanguageService).active;
  public readonly count = this.cart.count;
  public readonly total = this.cart.total;

  public readonly rows = computed<CartDrawerLine[]>(() =>
    this.cart.lines().map((line) => ({ line, lineTotal: line.unitPrice * line.quantity })),
  );

  public setQuantity(variantId: string, quantity: number): void {
    this.cart.setQuantity(variantId, quantity);
  }

  public remove(variantId: string): void {
    this.cart.remove(variantId);
  }

  public clear(): void {
    this.cart.clear();
  }
}
