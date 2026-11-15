import { MatDialog } from '@angular/material/dialog';
import { CartDrawerComponent } from './cart-drawer.component';

/** Opens the cart as a side panel. Shared by the navbar cart and the "added to cart" toast. */
export function openCartDrawer(dialog: MatDialog): void {
  dialog.open(CartDrawerComponent, {
    position: { top: '0', right: '0' },
    height: '100vh',
    width: '440px',
    maxWidth: '100vw',
    panelClass: 'cart-drawer-panel',
    enterAnimationDuration: 0,
    exitAnimationDuration: 0,
  });
}
