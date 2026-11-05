import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'localizedCurrency', standalone: true })
export class LocalizedCurrencyPipe implements PipeTransform {
  public transform(value: number | null | undefined, lang: string): string {
    return new Intl.NumberFormat(lang, { style: 'currency', currency: 'USD' }).format(value ?? 0);
  }
}
