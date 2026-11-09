import { ChangeDetectionStrategy, Component, Signal, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogClose, MatDialogTitle } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { Category } from '../../../core/model/catalog.model';

export interface CategoriesDrawerData {
  /** Alphabetical; `undefined` while loading or when the request failed. Owned by the navbar, which fetches it once. */
  categories: Signal<Category[] | undefined>;
}

/** Phone version of the navbar's categories menu: a panel that slides in from the left. */
@Component({
  selector: 'cs-categories-drawer',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatDialogClose,
    MatDialogTitle,
    MatIconModule,
    RouterLink,
    TranslocoPipe,
  ],
  templateUrl: './categories-drawer.component.html',
  styleUrl: './categories-drawer.component.scss',
})
export class CategoriesDrawerComponent {
  protected readonly categories = inject<CategoriesDrawerData>(MAT_DIALOG_DATA).categories;
}
