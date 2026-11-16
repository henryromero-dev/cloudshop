import { ChangeDetectionStrategy, Component, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

/**
 * The eye at the end of a password field: shows what is typed, or hides it again. Each field has its own, so the
 * customer decides field by field. It is given the input (a template reference, `#pwd`) and changes its type, which
 * keeps every form from carrying a signal and a method for it. Put it in the field as a suffix:
 *
 *     <input matInput type="password" #pwd />
 *     <cs-password-toggle matSuffix [field]="pwd" />
 */
@Component({
  selector: 'cs-password-toggle',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe],
  template: `
    <button
      type="button"
      mat-icon-button
      class="password-toggle"
      [attr.aria-label]="(revealed() ? 'password.hide' : 'password.show') | transloco"
      [attr.aria-pressed]="revealed()"
      (click)="toggle()"
    >
      <mat-icon aria-hidden="true">{{ revealed() ? 'visibility_off' : 'visibility' }}</mat-icon>
    </button>
  `,
  styles: ':host { display: inline-flex; }',
})
export class PasswordToggleComponent {
  /** The password input this eye is for. */
  public readonly field = input.required<HTMLInputElement>();
  public readonly revealed = signal(false);

  public toggle(): void {
    this.set(!this.revealed());
  }

  /** Back to dots, e.g. when the form was sent and emptied. */
  public hide(): void {
    this.set(false);
  }

  private set(revealed: boolean): void {
    this.revealed.set(revealed);
    this.field().type = revealed ? 'text' : 'password';
  }
}
