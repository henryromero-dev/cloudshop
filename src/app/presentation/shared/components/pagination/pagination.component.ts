import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';

@Component({
  selector: 'cs-pagination',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatSelectModule, TranslocoPipe],
  templateUrl: './pagination.component.html',
  styleUrl: './pagination.component.scss',
})
export class PaginationComponent {
  public readonly total = input.required<number>();
  public readonly page = input(1);
  public readonly pageSize = input(10);
  public readonly pageSizeOptions = input<number[]>([5, 10, 25]);

  public readonly pageChange = output<number>();
  public readonly pageSizeChange = output<number>();

  public readonly totalPages = computed(() =>
    Math.max(1, Math.ceil(this.total() / this.pageSize())),
  );
  public readonly rangeStart = computed(() =>
    this.total() === 0 ? 0 : (this.page() - 1) * this.pageSize() + 1,
  );
  public readonly rangeEnd = computed(() => Math.min(this.page() * this.pageSize(), this.total()));
  public readonly hasPrevious = computed(() => this.page() > 1);
  public readonly hasNext = computed(() => this.page() < this.totalPages());
  public readonly canChangeSize = computed(() => this.pageSizeOptions().length > 1);
}
