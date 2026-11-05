import { Injectable } from '@angular/core';
import type { PayPalNamespace } from '@paypal/paypal-js';
import {
  PaymentButtonsConfig,
  PaymentButtonsHandle,
  PaymentButtonsHandlers,
  PaymentGateway,
} from '../../core/ports/payment.gateway';

/**
 * Renders the PayPal buttons. The payment itself is created and captured by the API
 * (`createOrder` / `onApprove` only relay the PayPal order id), so amounts never come from the browser.
 */
@Injectable()
export class PaypalPaymentGateway extends PaymentGateway {
  private sdk: { key: string; promise: Promise<PayPalNamespace | null> } | null = null;

  public async mountButtons(
    container: HTMLElement,
    config: PaymentButtonsConfig,
    handlers: PaymentButtonsHandlers,
  ): Promise<PaymentButtonsHandle> {
    const paypal = await this.loadSdk(config);
    if (!paypal?.Buttons) {
      throw new Error('paypal_sdk_unavailable');
    }

    const buttons = paypal.Buttons({
      style: { layout: 'vertical', shape: 'pill', color: 'gold', label: 'paypal' },
      onClick: (_data, actions) => (handlers.validate() ? actions.resolve() : actions.reject()),
      createOrder: () => handlers.createPayment(),
      onApprove: async (data) => handlers.onApproved(data.orderID),
      onCancel: () => handlers.onCancelled(),
      onError: (error) => handlers.onError(error),
    });

    if (!buttons.isEligible()) {
      throw new Error('paypal_buttons_not_eligible');
    }
    await buttons.render(container);

    return {
      destroy: () => {
        void buttons.close();
      },
    };
  }

  private loadSdk(config: PaymentButtonsConfig): Promise<PayPalNamespace | null> {
    const key = `${config.clientId}:${config.currency}`;
    if (this.sdk?.key !== key) {
      const promise = import('@paypal/paypal-js')
        .then(({ loadScript }) =>
          loadScript({
            clientId: config.clientId,
            currency: config.currency,
            intent: 'capture',
            components: 'buttons',
          }),
        )
        .catch((error: unknown) => {
          this.sdk = null;
          throw error;
        });
      this.sdk = { key, promise };
    }
    return this.sdk.promise;
  }
}
