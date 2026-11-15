import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { Variant } from '../../../../core/model/catalog.model';
import { LanguageService } from '../../../shared/services/language.service';
import { VariantsListComponent } from './variants-list.component';

const variant = (overrides: Partial<Variant> = {}): Variant => ({
  id: 'v-1',
  name: 'Camiseta oversize de algodón orgánico, color rojo cereza',
  sku: 'TS-1',
  stock: 5,
  price: 20,
  discount: 0,
  tax: 10,
  image: '/api/media/images/2026/11/red.webp',
  isMain: true,
  active: true,
  zIndex: 0,
  color: { id: 'c-1', name: 'Rojo', code: 'RED', hex: '#f00' },
  size: { id: 's-1', name: 'Mediana', code: 'M', order: 2 } as Variant['size'],
  gender: null,
  ...overrides,
});

describe('VariantsListComponent', () => {
  let fixture: ComponentFixture<VariantsListComponent>;
  const html = () => fixture.nativeElement as HTMLElement;
  const rows = () => Array.from(html().querySelectorAll('tbody tr'));

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [{ provide: LanguageService, useValue: { active: signal('en') } }],
    });
    fixture = TestBed.createComponent(VariantsListComponent);
    fixture.componentRef.setInput('variants', [variant(), variant({ id: 'v-2', name: 'Gorra', sku: 'CAP-1', active: false, color: null, size: null, image: '' })]);
    fixture.detectChanges();
  });

  it('keeps few columns, so the table fits beside the product and the buttons never scroll out of view', () => {
    const heads = Array.from(html().querySelectorAll('thead th'));

    expect(heads).toHaveLength(5);
    expect(heads.at(-1)?.classList.contains('variants__col-actions')).toBe(true);
    expect(heads.filter((head) => head.classList.contains('variants__col-variant'))).toHaveLength(1);
  });

  it('puts what identifies a variant in one cell: picture, name, code, colour and size', () => {
    const cell = rows()[0].querySelector('td.variants__variant')!;

    expect(cell.querySelector('img')).not.toBeNull();
    expect(cell.querySelector('.variants__name')?.textContent).toContain('Camiseta oversize');
    expect(cell.textContent).toContain('TS-1');
    expect(cell.textContent).toContain('Rojo · M');
  });

  it('leaves out the colour and size line for a variant that has none, and the picture too', () => {
    const cell = rows()[1].querySelector('td.variants__variant')!;

    expect(cell.querySelectorAll('.variants__detail')).toHaveLength(1);
    expect(cell.querySelector('img')).toBeNull();
  });

  it('shows stock, price and whether it is active beside it', () => {
    const cells = Array.from(rows()[0].querySelectorAll('td')).map((cell) => cell.textContent?.replace(/\s+/g, ' ').trim());

    expect(cells[1]).toBe('5');
    // 20 plus 10 % tax: the table shows what the customer pays.
    expect(cells[2]).toContain('22.00');
    expect(cells[3]).toContain('common.yes');
    expect(rows()[1].textContent).toContain('common.no');
  });

  it('asks for a new variant, and to edit or remove one', () => {
    const asked: string[] = [];
    fixture.componentInstance.create.subscribe(() => asked.push('create'));
    fixture.componentInstance.edit.subscribe((index) => asked.push(`edit ${index}`));
    fixture.componentInstance.remove.subscribe((index) => asked.push(`remove ${index}`));

    html().querySelector<HTMLButtonElement>('.page__header button')!.click();
    const [edit, remove] = Array.from(rows()[1].querySelectorAll<HTMLButtonElement>('button'));
    edit.click();
    remove.click();

    expect(asked).toEqual(['create', 'edit 1', 'remove 1']);
  });
});
