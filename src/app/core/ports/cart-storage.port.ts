import { CartLine } from '../model/sales.model';

/** Where a guest's cart is remembered on this device between visits. */
export abstract class CartStoragePort {
  abstract read(): CartLine[];
  abstract write(lines: CartLine[]): void;
  abstract clear(): void;
}
