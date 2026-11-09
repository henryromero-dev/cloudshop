import { ChangeDetectionStrategy, Component, DestroyRef, afterNextRender, inject, output, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe } from '@jsverse/transloco';
import { AuthStore } from '../../../../application/state/auth.store';
import { TextCaptchaChallenge } from '../../../../core/model/auth.model';

/** What the visitor typed, with the id of the picture it answers. */
export interface TextCaptchaAnswer {
  id: string;
  answer: string;
}

/**
 * Picture of random characters to type back. Emits the answer while it has text, and `null` otherwise.
 * A picture is good for a single attempt: call `reset()` after the server has used (or refused) it.
 */
@Component({
  selector: 'cs-text-captcha',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatFormFieldModule, MatIconModule, MatInputModule, TranslocoPipe],
  templateUrl: './text-captcha.component.html',
  styleUrl: './text-captcha.component.scss',
})
export class TextCaptchaComponent {
  private readonly auth = inject(AuthStore);
  private readonly destroyRef = inject(DestroyRef);

  public readonly answerChange = output<TextCaptchaAnswer | null>();
  /** The picture could not be fetched. */
  public readonly loadFailed = output<void>();

  protected readonly challenge = signal<TextCaptchaChallenge | null>(null);
  protected readonly typed = signal('');

  constructor() {
    // Browser only: `afterNextRender` never runs while the server draws the page.
    afterNextRender(() => this.load());
  }

  public reset(): void {
    this.load();
  }

  protected onInput(event: Event): void {
    this.typed.set((event.target as HTMLInputElement).value);
    this.emit();
  }

  private load(): void {
    this.challenge.set(null);
    this.typed.set('');
    this.emit();
    this.auth
      .textCaptcha()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: (challenge) => this.challenge.set(challenge),
        error: () => this.loadFailed.emit(),
      });
  }

  private emit(): void {
    const challenge = this.challenge();
    const answer = this.typed().trim();
    this.answerChange.emit(challenge && answer ? { id: challenge.id, answer } : null);
  }
}
