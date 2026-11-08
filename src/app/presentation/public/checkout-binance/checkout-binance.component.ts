import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  effect,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { firstValueFrom } from 'rxjs';
import { CartStore } from '../../../application/state/cart.store';
import { CheckoutRepository } from '../../../core/ports/checkout.repository';
import { problemOf } from '../../../infrastructure/http/http-error';

type BinanceState = 'checking' | 'waiting' | 'timeout' | 'failed' | 'missing';

/** Binance can take a moment to report a payment: ask a few times, three seconds apart, before giving up. */
const ATTEMPTS = 10;
const WAIT_MS = 3000;
const NOT_YET = new Set(['payment_not_completed', 'payment_in_progress']);

const pause = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/**
 * Where Binance sends the customer back to. The order is only created once the server has asked Binance
 * whether the payment arrived, so landing here never proves anything by itself.
 */
@Component({
  selector: 'cs-checkout-binance',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, MatButtonModule, MatIconModule, MatProgressSpinnerModule, TranslocoPipe],
  templateUrl: './checkout-binance.component.html',
  styleUrl: './checkout-binance.component.scss',
})
export class CheckoutBinanceComponent {
  private readonly checkout = inject(CheckoutRepository);
  private readonly cart = inject(CartStore);
  private readonly router = inject(Router);

  /** Our reference for the payment, taken from the address Binance returns to. */
  public readonly ref = input<string>();
  public readonly state = signal<BinanceState>('checking');
  public readonly errorKey = signal<string | null>(null);
  private alive = true;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.alive = false));
    effect(() => {
      const reference = this.ref();
      untracked(() => {
        if (reference) {
          void this.confirm(reference);
        } else {
          this.state.set('missing');
        }
      });
    });
  }

  public retry(): void {
    const reference = this.ref();
    if (reference) {
      void this.confirm(reference);
    }
  }

  private async confirm(reference: string): Promise<void> {
    this.state.set('checking');
    this.errorKey.set(null);
    for (let attempt = 0; attempt < ATTEMPTS && this.alive; attempt += 1) {
      try {
        const order = await firstValueFrom(this.checkout.confirmBinancePayment(reference));
        this.cart.clear();
        await this.router.navigate(['/checkout/confirmation', order.id], { replaceUrl: true });
        return;
      } catch (error) {
        const code = error instanceof HttpErrorResponse ? problemOf(error)?.code : undefined;
        if (!code || !NOT_YET.has(code)) {
          this.errorKey.set(code ? `errors.code.${code}` : 'errors.unexpected');
          this.state.set('failed');
          return;
        }
        this.state.set('waiting');
        await pause(WAIT_MS);
      }
    }
    if (this.alive) {
      this.state.set('timeout');
    }
  }
}
