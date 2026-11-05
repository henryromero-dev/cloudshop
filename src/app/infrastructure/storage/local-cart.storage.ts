import { Injectable } from '@angular/core';
import { CartLine } from '../../core/model/sales.model';
import { CartStoragePort } from '../../core/ports/cart-storage.port';

const STORAGE_KEY = 'baddies.cart';

const isLine = (value: unknown): value is CartLine => {
  const line = value as Partial<CartLine> | null;
  return (
    !!line &&
    typeof line.variantId === 'string' &&
    typeof line.productId === 'string' &&
    typeof line.name === 'string' &&
    typeof line.unitPrice === 'number' &&
    Number.isInteger(line.quantity) &&
    (line.quantity as number) > 0
  );
};

@Injectable()
export class LocalCartStorage extends CartStoragePort {
  public read(): CartLine[] {
    try {
      const parsed: unknown = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(parsed) ? parsed.filter(isLine) : [];
    } catch {
      return [];
    }
  }

  public write(lines: CartLine[]): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(lines));
    } catch {
      return;
    }
  }

  public clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  }
}
