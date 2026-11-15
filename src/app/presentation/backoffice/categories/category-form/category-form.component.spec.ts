import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Category, CategoryInput } from '../../../../core/model/catalog.model';
import { CategoryRepository } from '../../../../core/ports/category.repository';
import { FormScreen, configureFormScreen, typeInto } from '../../backoffice-form.testing';
import { CategoryFormComponent } from './category-form.component';

const category = {
  id: 'cat-1',
  name: 'Camisetas',
  code: 'camisetas',
  description: '',
  image: null,
  featured: false,
  meta: { title: '', keywords: '', description: '' },
  createdAt: '2026-11-15T12:00:00.000Z',
  updatedAt: '2026-11-15T12:00:00.000Z',
  createdBy: 'admin',
  updatedBy: 'admin',
} as Category;

describe('CategoryFormComponent', () => {
  let screen: FormScreen;
  let stored: Category | null;
  let getById: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;

  const open = async (id?: string): Promise<ComponentFixture<CategoryFormComponent>> => {
    const fixture = TestBed.createComponent(CategoryFormComponent);
    fixture.componentRef.setInput('id', id);
    fixture.detectChanges();
    await screen.settle();
    fixture.detectChanges();
    return fixture;
  };
  const html = (fixture: ComponentFixture<CategoryFormComponent>) => fixture.nativeElement as HTMLElement;
  const field = (fixture: ComponentFixture<CategoryFormComponent>, name: string) =>
    html(fixture).querySelector<HTMLInputElement>(`input[formControlName="${name}"]`)!;
  const saveButton = (fixture: ComponentFixture<CategoryFormComponent>) => html(fixture).querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const type = (fixture: ComponentFixture<CategoryFormComponent>, name: string, value: string) => {
    typeInto(field(fixture, name), value);
    fixture.detectChanges();
  };

  beforeEach(() => {
    stored = category;
    getById = vi.fn(() => of(stored));
    save = vi.fn((input: CategoryInput) => {
      stored = { ...category, ...input, id: input.id ?? 'new-id' } as Category;
      return of(stored);
    });
    remove = vi.fn(() => of(undefined));
    screen = configureFormScreen([{ provide: CategoryRepository, useValue: { getById, save, delete: remove } }]);
  });

  describe('a category that exists', () => {
    it('shows what is saved, with nothing to save and nothing to lose', async () => {
      const fixture = await open('cat-1');

      expect(field(fixture, 'name').value).toBe('Camisetas');
      expect(saveButton(fixture).disabled).toBe(true);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('can be saved once a field changes, and that change is something to lose until then', async () => {
      const fixture = await open('cat-1');

      type(fixture, 'name', 'Camisetas de verano');

      expect(saveButton(fixture).disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);
    });

    it('counts a new picture as a change too, though it is not a field of the form', async () => {
      const fixture = await open('cat-1');

      fixture.componentInstance.image.set('/api/media/images/2026/11/new.webp');
      fixture.detectChanges();

      expect(saveButton(fixture).disabled).toBe(false);
      expect(screen.unsaved.hasUnsaved()).toBe(true);

      fixture.componentInstance.image.set(null);
      fixture.detectChanges();
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('cannot be saved without its name or its code', async () => {
      const fixture = await open('cat-1');

      type(fixture, 'name', '');
      expect(saveButton(fixture).disabled).toBe(true);

      type(fixture, 'name', 'Camisetas');
      type(fixture, 'code', '');
      expect(saveButton(fixture).disabled).toBe(true);
    });

    it('is saved with the picture and the fields, and goes back to having nothing to lose', async () => {
      const fixture = await open('cat-1');
      type(fixture, 'name', 'Camisetas de verano');
      fixture.componentInstance.image.set('/api/media/images/2026/11/new.webp');

      saveButton(fixture).click();
      await screen.settle();
      fixture.detectChanges();

      expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: 'cat-1', name: 'Camisetas de verano', image: '/api/media/images/2026/11/new.webp' }));
      expect(screen.notifications.success).toHaveBeenCalledWith('backoffice.category.saved');
      expect(screen.unsaved.hasUnsaved()).toBe(false);
      expect(screen.navigate).not.toHaveBeenCalled();
    });

    it('is deleted once confirmed, without asking about the edits that go with it', async () => {
      const fixture = await open('cat-1');
      type(fixture, 'name', 'Camisetas de verano');

      fixture.componentInstance.remove();
      await screen.settle();

      expect(screen.confirm).toHaveBeenCalledOnce();
      expect(remove).toHaveBeenCalledWith('cat-1');
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/categories']);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('stays when the deletion is not confirmed', async () => {
      screen.confirm.mockReturnValue(of(false));
      const fixture = await open('cat-1');

      fixture.componentInstance.remove();
      await screen.settle();

      expect(remove).not.toHaveBeenCalled();
      expect(screen.navigate).not.toHaveBeenCalled();
    });

    it('goes back to the list, saying so, when it does not exist', async () => {
      stored = null;
      await open('gone');

      expect(screen.notifications.error).toHaveBeenCalledWith('errors.not_found');
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/categories']);
    });
  });

  describe('a new category', () => {
    it('cannot be saved until it has a name and a code', async () => {
      const fixture = await open();
      expect(saveButton(fixture).disabled).toBe(true);

      type(fixture, 'name', 'Gorras');
      expect(saveButton(fixture).disabled).toBe(true);

      type(fixture, 'code', 'gorras');
      expect(saveButton(fixture).disabled).toBe(false);
    });

    it('is saved, then opened, with nothing left to lose on the way', async () => {
      const fixture = await open();
      type(fixture, 'name', 'Gorras');
      type(fixture, 'code', 'gorras');
      fixture.componentInstance.image.set('/api/media/images/2026/11/cap.webp');
      expect(screen.unsaved.hasUnsaved()).toBe(true);

      saveButton(fixture).click();
      await screen.settle();

      expect(save).toHaveBeenCalledWith(expect.objectContaining({ id: undefined, name: 'Gorras' }));
      expect(screen.navigate).toHaveBeenCalledWith(['/backoffice/category', 'new-id']);
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });

    it('is not asked about while nothing was typed', async () => {
      await open();
      expect(screen.unsaved.hasUnsaved()).toBe(false);
    });
  });
});
