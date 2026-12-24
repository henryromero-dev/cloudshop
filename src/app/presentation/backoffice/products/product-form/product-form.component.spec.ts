import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product, ProductInput, Variant } from '../../../../core/model/catalog.model';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { ProductRepository } from '../../../../core/ports/product.repository';
import { ReferenceDataRepository } from '../../../../core/ports/reference-data.repository';
import { FormScreen, configureFormScreen, typeInto } from '../../backoffice-form.testing';
import { ProductFormComponent } from './product-form.component';

const variant = (overrides: Partial<Variant> = {}): Variant => ({
  id: 'v-1',
  name: 'Roja',
  sku: 'TS-1',
  stock: 5,
  price: 20,
  discount: 0,
  tax: 10,
  image: '/api/media/images/2026/11/red.webp',
  isMain: true,
  active: true,
  zIndex: 0,
  color: null,
  size: null,
  gender: null,
  ...overrides,
});

const product = (overrides: Partial<Product> = {}): Product =>
  ({
    id: 'p-1',
    name: 'Camiseta',
    description: '',
    brand: 'Baddies',
    weight: 0.3,
    freeShipping: false,
    keywords: '',
    published: true,
    featured: false,
    isNew: false,
    mainImage: '/api/media/images/2026/11/main.webp',
    categoryIds: ['cat-1'],
    variants: [variant()],
    createdAt: '2026-11-15T12:00:00.000Z',
    updatedAt: '2026-11-15T12:00:00.000Z',
    createdBy: 'admin',
    updatedBy: 'admin',
    ...overrides,
  }) as Product;

describe('ProductFormComponent', () => {
  let screen: FormScreen;
  let stored: Product | null;
  let getById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;

  const open = async (id?: string): Promise<ComponentFixture<ProductFormComponent>> => {
    const fixture = TestBed.createComponent(ProductFormComponent);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<ProductFormComponent>) => fixture.nativeElement as HTMLElement;
  const name = (fixture: ComponentFixture<ProductFormComponent>) => html(fixture).querySelector<HTMLInputElement>('input[formControlName="name"]')!;
  const saveButton = (fixture: ComponentFixture<ProductFormComponent>) =>
    Array.from(html(fixture).querySelectorAll<HTMLButtonElement>('.page__header button')).find((button) => button.textContent?.includes('common.save_changes'));
  const notices = (fixture: ComponentFixture<ProductFormComponent>) =>
    Array.from(html(fixture).querySelectorAll('.product-form__notice')).map((notice) => notice.textContent?.replace(/\s+/g, ' ').trim());
  const type = (fixture: ComponentFixture<ProductFormComponent>, value: string) => {
    typeInto(name(fixture), value);
    fixture.detectChanges();
  };
  const sent = () => save.mock.calls.at(-1)![0] as ProductInput;

  beforeEach(() => {
    stored = product();
    getById = vi.fn(() => of(stored));
    save = vi.fn((input: ProductInput) => {
      stored = product({ ...input, id: input.id ?? 'new-id' } as Partial<Product>);
      return of(stored);
    });
    remove = vi.fn(() => of(undefined));
    screen = configureFormScreen([
      { provide: ProductRepository, useValue: { getById, save, delete: remove } },
      { provide: CategoryRepository, useValue: { listAll: () => of([{ id: 'cat-1', name: 'Camisetas' }, { id: 'cat-2', name: 'Gorras' }]) } },
      { provide: ReferenceDataRepository, useValue: { listColors: () => of([]), listSizes: () => of([]), listGenders: () => of([]) } },
    ]);
  });

  describe('a product that exists', () => {
    it('shows what is saved, with nothing to save, nothing to lose and nothing wrong', async () => {
      const fixture = await open('p-1');

      expect(name(fixture).value).toBe('Camiseta');
      expect(saveButton(fixture)?.disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
      expect(notices(fixture)).toEqual([]);
    });

    it('can be saved once a field changes, which is something to lose until then', async () => {
      const fixture = await open('p-1');

      type(fixture, 'Camiseta de verano');

      expect(saveButton(fixture)?.disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('cannot be saved without its name', async () => {
      const fixture = await open('p-1');

      type(fixture, '');

      expect(saveButton(fixture)?.disabled).toBe(true);
    });
  });

  describe('what is edited outside the fields', () => {
    it.each([
      ['the main picture', (component: ProductFormComponent) => component.mainImage.set('/api/media/images/2026/11/other.webp'), (component: ProductFormComponent) => component.mainImage.set('/api/media/images/2026/11/main.webp')],
      ['the categories', (component: ProductFormComponent) => component.categoryIds.set(['cat-1', 'cat-2']), (component: ProductFormComponent) => component.categoryIds.set(['cat-1'])],
      ['a variant', (component: ProductFormComponent) => component.variants.update((items) => [{ ...items[0], stock: 9 }]), (component: ProductFormComponent) => component.variants.update((items) => [{ ...items[0], stock: 5 }])],
    ])('counts %s as a change, and no longer once it is as it was', async (_label, change, undo) => {
      const fixture = await open('p-1');
      const component = fixture.componentInstance;

      change(component);
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);

      undo(component);
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('does not mind the order the categories were picked in', async () => {
      stored = product({ categoryIds: ['cat-1', 'cat-2'] });
      const fixture = await open('p-1');

      fixture.componentInstance.categoryIds.set(['cat-2', 'cat-1']);
      fixture.detectChanges();

      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });
  });

  describe('what keeps it from being saved', () => {
    it('is said next to the variants as soon as there is none, not when Save is pressed', async () => {
      const fixture = await open('p-1');

      fixture.componentInstance.removeVariant(0);
      fixture.detectChanges();

      expect(notices(fixture)).toEqual([expect.stringContaining('backoffice.product.variant_required')]);
      expect(saveButton(fixture)?.disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('clears once a variant is added', async () => {
      const fixture = await open('p-1');
      fixture.componentInstance.removeVariant(0);

      fixture.componentInstance.startVariant();
      fixture.componentInstance.saveVariant(variant({ id: '', sku: 'TS-2' }));
      fixture.detectChanges();

      expect(notices(fixture)).toEqual([]);
      expect(saveButton(fixture)?.disabled).toBe(false);
    });

    it('is said when the product is published while its main variant is not active', async () => {
      stored = product({ published: true, variants: [variant({ active: false })] });
      const fixture = await open('p-1');

      expect(notices(fixture)).toEqual([expect.stringContaining('backoffice.product.main_variant_active')]);
      fixture.componentInstance.form.controls.name.setValue('Otro nombre');
      fixture.componentInstance.form.markAsDirty();
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(true);
    });

    it('goes away by not publishing it, or by activating the main variant', async () => {
      stored = product({ published: true, variants: [variant({ active: false })] });
      const fixture = await open('p-1');

      fixture.componentInstance.form.controls.published.setValue(false);
      fixture.detectChanges();
      expect(notices(fixture)).toEqual([]);

      fixture.componentInstance.form.controls.published.setValue(true);
      fixture.componentInstance.variants.update((items) => [{ ...items[0], active: true }]);
      fixture.detectChanges();
      expect(notices(fixture)).toEqual([]);
      expect(saveButton(fixture)?.disabled).toBe(false);
    });

    it('does not mind an inactive main variant while the product is not published', async () => {
      stored = product({ published: false, variants: [variant({ active: false })] });
      const fixture = await open('p-1');

      expect(notices(fixture)).toEqual([]);
    });
  });

  describe('saving', () => {
    it('sends the fields, the picture, the categories and the variants, and goes back to having nothing to lose', async () => {
      const fixture = await open('p-1');
      type(fixture, 'Camiseta de verano');
      fixture.componentInstance.categoryIds.set(['cat-1', 'cat-2']);

      saveButton(fixture)!.click();
      await screen.settle();
      fixture.detectChanges();

      expect(sent()).toMatchObject({
        id: 'p-1',
        name: 'Camiseta de verano',
        mainImage: '/api/media/images/2026/11/main.webp',
        categoryIds: ['cat-1', 'cat-2'],
      });
      expect(sent().variants).toHaveLength(1);
      expect(screen.notifications.success).toHaveBeenCalledWith('backoffice.product.saved');
      expect(screen.unsaved.hasUnsaved()).toBe(false);
      expect(saveButton(fixture)?.disabled).toBe(true);
      expect(screen.navigate).not.toHaveBeenCalled();
    });

    it('is hidden while a variant is being edited, since the variant has its own buttons', async () => {
      const fixture = await open('p-1');

      fixture.componentInstance.startVariant();
      fixture.detectChanges();

      expect(saveButton(fixture)).toBeUndefined();
      expect(html(fixture).querySelector('cs-variant-form')).not.toBeNull();
    });
  });

  describe('a new product', () => {
    it('needs a name and at least one variant before it can be saved', async () => {
      const fixture = await open();
      expect(saveButton(fixture)?.disabled).toBe(true);
      expect(notices(fixture)).toEqual([expect.stringContaining('backoffice.product.variant_required')]);

      type(fixture, 'Gorra');
      expect(saveButton(fixture)?.disabled).toBe(true);

      fixture.componentInstance.form.controls.weight.setValue(0.3);
      fixture.componentInstance.startVariant();
      fixture.componentInstance.saveVariant(variant({ id: '' }));
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(false);
    });

    it('is saved, then opened, with nothing left to lose on the way', async () => {
      const fixture = await open();
      type(fixture, 'Gorra');
      fixture.componentInstance.form.controls.weight.setValue(0.3);
      fixture.componentInstance.startVariant();
      fixture.componentInstance.saveVariant(variant({ id: '' }));
      fixture.detectChanges();
      expect(screen.unsaved.hasUnsaved()).toBe(true);

      saveButton(fixture)!.click();
      await screen.settle();

      expect(sent()).toMatchObject({ id: undefined, name: 'Gorra' });
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/product', 'new-id']);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('is not asked about while nothing was typed', async () => {
      await open();
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });
  });

  describe('shipping', () => {
    it('needs a weight unless the product ships free', async () => {
      const fixture = await open('p-1');
      const { weight, freeShipping } = fixture.componentInstance.form.controls;

      weight.setValue(0);
      weight.markAsDirty();
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(true);

      freeShipping.setValue(true);
      freeShipping.markAsDirty();
      fixture.detectChanges();
      expect(saveButton(fixture)?.disabled).toBe(false);

      saveButton(fixture)!.click();
      await screen.settle();
      expect(sent()).toMatchObject({ weight: 0, freeShipping: true });
    });

    it('says so on opening a product that was saved without one', async () => {
      stored = product({ weight: 0 });
      const fixture = await open('p-1');

      expect(html(fixture).textContent).toContain('backoffice.product.weight_required');
    });
  });

  describe('deleting', () => {
    it('goes ahead once confirmed, without asking about the edits that go with it', async () => {
      const fixture = await open('p-1');
      type(fixture, 'Camiseta de verano');

      fixture.componentInstance.remove();
      await screen.settle();

      expect(screen.confirm).toHaveBeenCalledOnce();
      expect(remove).toHaveBeenCalledWith('p-1');
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/products']);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('does nothing when it is not confirmed', async () => {
      screen.confirm.mockReturnValue(of(false));
      const fixture = await open('p-1');

      fixture.componentInstance.remove();
      await screen.settle();

      expect(remove).not.toHaveBeenCalled();
    });
  });

  it('goes back to the list, saying so, when the product does not exist', async () => {
    stored = null;
    await open('gone');

    expect(screen.notifications.error).toHaveBeenCalledWith('errors.not_found');
    expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/products']);
  });
});
