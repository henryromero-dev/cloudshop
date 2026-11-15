import { Pipe, PipeTransform } from '@angular/core';

@Pipe({ name: 'localizedBolivares', standalone: true })
export class LocalizedBolivaresPipe implements PipeTransform {
  public transform(value: number | null | undefined, lang: string): string {
    const amount = new Intl.NumberFormat(lang, { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value ?? 0);
    return `Bs. ${amount}`;
  }
}
