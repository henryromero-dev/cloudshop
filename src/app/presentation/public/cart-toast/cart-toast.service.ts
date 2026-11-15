import { isPlatformBrowser } from '@angular/common';
import { Injectable, PLATFORM_ID, inject } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { CartToastComponent, CartToastData } from './cart-toast.component';

/** Keep in sync with the `cart-toast-timer` animation in the toast's styles. */
const DURATION_MS = 3500;

@Injectable({ providedIn: 'root' })
export class CartToastService {
  private readonly snackBar = inject(MatSnackBar);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  public show(data: CartToastData): void {
    // There is no screen while the server draws a page.
    if (!this.isBrowser) {
      return;
    }
    this.snackBar.openFromComponent(CartToastComponent, {
      data,
      duration: DURATION_MS,
      horizontalPosition: 'right',
      verticalPosition: 'top',
      panelClass: 'cart-toast-panel',
    });
  }
}
