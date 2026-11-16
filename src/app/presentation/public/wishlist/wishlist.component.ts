import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, ElementRef, Injector, afterNextRender, effect, inject, untracked, viewChild } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { WishlistStore } from '../../../application/state/wishlist.store';
import { ProductCardComponent } from '../product-card/product-card.component';

/** The products the customer saved, to come back to them. Taking the heart off a card takes it off the list. */
@Component({
  selector: 'cs-wishlist',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, TranslocoPipe, ProductCardComponent],
  templateUrl: './wishlist.component.html',
  styleUrl: './wishlist.component.scss',
})
export class WishlistComponent {
  private readonly wishlist = inject(WishlistStore);
  private readonly document = inject(DOCUMENT);
  private readonly injector = inject(Injector);
  private readonly title = viewChild<ElementRef<HTMLElement>>('title');

  public readonly products = this.wishlist.products;
  public readonly loaded = this.wishlist.loaded;
  public readonly failed = this.wishlist.failed;

  constructor() {
    // Read again on arrival, so what was saved from another device or tab is there.
    this.wishlist.load();

    let shown = this.products().length;
    effect(() => {
      const now = this.products().length;
      untracked(() => {
        if (now < shown) {
          afterNextRender(
            () => {
              const active = this.document.activeElement;
              if (!active || active === this.document.body) {
                this.title()?.nativeElement.focus();
              }
            },
            { injector: this.injector },
          );
        }
        shown = now;
      });
    });
  }

  public retry(): void {
    this.wishlist.load();
  }
}
