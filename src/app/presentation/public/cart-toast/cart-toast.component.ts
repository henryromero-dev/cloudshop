import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MAT_SNACK_BAR_DATA, MatSnackBarRef } from '@angular/material/snack-bar';
import { TranslocoPipe } from '@jsverse/transloco';
import { openCartDrawer } from '../cart-drawer/open-cart-drawer';

export interface CartToastData {
  name: string;
  image: string;
}

@Component({
  selector: 'cs-cart-toast',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe],
  templateUrl: './cart-toast.component.html',
  styleUrl: './cart-toast.component.scss',
})
export class CartToastComponent {
  private readonly ref = inject<MatSnackBarRef<CartToastComponent>>(MatSnackBarRef);
  private readonly dialog = inject(MatDialog);

  public readonly data = inject<CartToastData>(MAT_SNACK_BAR_DATA);

  public viewCart(): void {
    this.ref.dismiss();
    openCartDrawer(this.dialog);
  }

  public close(): void {
    this.ref.dismiss();
  }
}
