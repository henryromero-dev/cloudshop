import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CategoryRepository } from '../../../core/ports/category.repository';
import { ProductRepository } from '../../../core/ports/product.repository';
import { InViewDirective } from '../../shared/directives/in-view.directive';
import { ProductCardComponent } from '../product-card/product-card.component';
import { safeResource } from '../../../application/safe-resource';

const FEATURED_LIMIT = 4;
const NEW_LIMIT = 4;
const CATEGORY_LIMIT = 4;
const MARQUEE_REPEATS = 30;

@Component({
  selector: 'cs-home',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, TranslocoPipe, InViewDirective, ProductCardComponent],
  templateUrl: './home.component.html',
  styleUrl: './home.component.scss',
})
export class HomeComponent {
  private readonly products = inject(ProductRepository);
  private readonly categories = inject(CategoryRepository);

  public readonly marqueeItems = Array.from({ length: MARQUEE_REPEATS });

  public readonly featured = safeResource({
    stream: () => this.products.listFeatured(FEATURED_LIMIT),
  });
  public readonly newest = safeResource({
    stream: () => this.products.listNew(NEW_LIMIT),
  });
  public readonly popularCategories = safeResource({
    stream: () => this.categories.listFeatured(CATEGORY_LIMIT),
  });
}
