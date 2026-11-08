import { ChangeDetectionStrategy, Component } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';

/** The clauses of the terms, in order. Their title and text live under `public.terms.sections.<id>` in every language. */
const SECTIONS = [
  'acceptance',
  'platform',
  'products',
  'prices',
  'orders',
  'payment',
  'shipping',
  'returns',
  'account',
  'privacy',
  'intellectual',
  'liability',
  'changes',
  'law',
] as const;

@Component({
  selector: 'cs-terms',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, TranslocoPipe],
  templateUrl: './terms.component.html',
  styleUrl: './terms.component.scss',
})
export class TermsComponent {
  public readonly sections = SECTIONS;
}
