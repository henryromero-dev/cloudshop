export interface PaymentButtonsConfig {
  clientId: string;
  currency: string;
}

export interface PaymentButtonsHandlers {
  validate: () => boolean;
  /** Asks the server to open the payment and resolves with the provider's order id. */
  createPayment: () => Promise<string>;
  /** Called once the buyer approved the payment; the server captures it. */
  onApproved: (providerOrderId: string) => void;
  onCancelled: () => void;
  onError: (error: unknown) => void;
}

export interface PaymentButtonsHandle {
  destroy: () => void;
}

export abstract class PaymentGateway {
  abstract mountButtons(
    container: HTMLElement,
    config: PaymentButtonsConfig,
    handlers: PaymentButtonsHandlers,
  ): Promise<PaymentButtonsHandle>;
}
