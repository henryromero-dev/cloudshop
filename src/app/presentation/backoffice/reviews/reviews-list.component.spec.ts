import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminReview } from '../../../core/model/review.model';
import { ReviewRepository } from '../../../core/ports/review.repository';
import { LanguageService } from '../../shared/services/language.service';
import { NotificationService } from '../../shared/services/notification.service';
import { ReviewsListComponent } from './reviews-list.component';

const review = (overrides: Partial<AdminReview> = {}): AdminReview => ({
  id: 'r-1',
  variants: [],
  productId: 'p-1',
  productName: 'Classic Tee',
  authorName: 'Ana L.',
  rating: 4,
  title: 'Muy bien',
  comment: 'Llegó rápido',
  reply: null,
  repliedAt: null,
  hiddenAt: null,
  createdAt: '2026-11-15T12:00:00.000Z',
  ...overrides,
});

describe('ReviewsListComponent', () => {
  let fixture: ComponentFixture<ReviewsListComponent>;
  let list: ReturnType<typeof vi.fn>;
  let setHidden: ReturnType<typeof vi.fn>;
  let reply: ReturnType<typeof vi.fn>;
  let edit: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;

  const html = () => fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      fixture.detectChanges();
      await fixture.whenStable();
      TestBed.tick();
    }
    fixture.detectChanges();
  };
  const open = async (items: AdminReview[]) => {
    list.mockReturnValue(of({ items, total: items.length, page: 1, pageSize: 10 }));
    fixture = TestBed.createComponent(ReviewsListComponent);
    await settle();
  };
  const rows = () => Array.from(html().querySelectorAll('tbody tr.data-table__row'));
  const button = (row: Element, label: string) => row.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

  beforeEach(() => {
    list = vi.fn();
    setHidden = vi.fn((_id: string, hidden: boolean) => of(review({ hiddenAt: hidden ? '2026-11-16T00:00:00.000Z' : null })));
    reply = vi.fn(() => of(review()));
    edit = vi.fn(() => of(review()));
    success = vi.fn();
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: LanguageService, useValue: { active: signal('en') } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
        { provide: ReviewRepository, useValue: { list, setHidden, reply, edit } },
      ],
    });
  });

  it('lists each review with its product, its stars and what was written', async () => {
    await open([review(), review({ id: 'r-2', productName: 'Hoodie', title: '', comment: '', reply: 'Gracias' })]);

    expect(rows()).toHaveLength(2);
    expect(rows()[0].querySelector('.reviews__product')?.textContent).toBe('Classic Tee');
    expect(rows()[0].querySelector('.reviews__product')?.getAttribute('href')).toBe('/backoffice/product/p-1');
    expect(rows()[0].querySelector('.reviews__review-title')?.textContent).toBe('Muy bien');
    expect(rows()[0].querySelector('.reviews__comment')?.textContent).toBe('Llegó rápido');
    expect(rows()[1].querySelector('.reviews__reply')?.textContent).toContain('Gracias');
    expect(rows()[1].querySelector('.reviews__review-title')).toBeNull();
  });

  it('says which color and size each review is about', async () => {
    await open([review({ variants: [{ color: 'Rosa', colorHex: '#e6177e', size: 'L' }] }), review({ id: 'r-2' })]);

    expect(rows()[0].querySelector('.reviews__variants .variant')?.textContent?.trim()).toBe('Rosa · L');
    expect(rows()[1].querySelector('.reviews__variants')).toBeNull();
  });

  it('says there is nothing to show when there are no reviews', async () => {
    await open([]);

    expect(html().querySelector('.data-table__empty')).not.toBeNull();
  });

  it('asks for all of them, and for the ones of a kind when the filter changes, from the first page', async () => {
    await open([review()]);
    expect(list).toHaveBeenLastCalledWith({ page: 1, pageSize: 10 }, { visibility: 'all' });

    fixture.componentInstance.page.set(3);
    fixture.componentInstance.filter('hidden');
    await settle();

    expect(list).toHaveBeenLastCalledWith({ page: 1, pageSize: 10 }, { visibility: 'hidden' });
  });

  describe('hiding', () => {
    it('hides a visible review at one click, tells the admin, and loads the list again', async () => {
      await open([review()]);
      const asked = list.mock.calls.length;

      button(rows()[0], 'backoffice.reviews.hide').click();
      await settle();

      expect(setHidden).toHaveBeenCalledWith('r-1', true);
      expect(success).toHaveBeenCalledWith('backoffice.reviews.hidden');
      expect(list.mock.calls.length).toBeGreaterThan(asked);
    });

    it('shows a hidden one again, marked as hidden in the meantime', async () => {
      await open([review({ hiddenAt: '2026-11-16T00:00:00.000Z' })]);

      expect(rows()[0].classList.contains('reviews__row--hidden')).toBe(true);
      button(rows()[0], 'backoffice.reviews.show').click();
      await settle();

      expect(setHidden).toHaveBeenCalledWith('r-1', false);
      expect(success).toHaveBeenCalledWith('backoffice.reviews.shown');
    });
  });

  describe('correcting the words', () => {
    const write = (selector: string, text: string) => {
      const field = html().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };
    const sendButton = () => html().querySelector<HTMLButtonElement>('.reviews__reply-form button[type="submit"]')!;

    it('opens the title and the comment as they are written', async () => {
      await open([review()]);

      button(rows()[0], 'backoffice.reviews.edit').click();
      fixture.detectChanges();

      expect(html().querySelector<HTMLInputElement>('.reviews__reply-form input')?.value).toBe('Muy bien');
      expect(html().querySelector<HTMLTextAreaElement>('.reviews__reply-form textarea')?.value).toBe('Llegó rápido');
    });

    it('sends them trimmed, closes the form, and loads the list again; the stars are not part of it', async () => {
      await open([review()]);
      button(rows()[0], 'backoffice.reviews.edit').click();
      fixture.detectChanges();
      write('.reviews__reply-form input', '  Bien ');
      write('.reviews__reply-form textarea', ' Texto corregido ');

      sendButton().click();
      await settle();

      expect(edit).toHaveBeenCalledWith('r-1', { title: 'Bien', comment: 'Texto corregido' });
      expect(success).toHaveBeenCalledWith('backoffice.reviews.edit_saved');
      expect(html().querySelector('.reviews__reply-form')).toBeNull();
    });

    it('closes without sending when cancelled, and never shows two forms at once', async () => {
      await open([review()]);
      button(rows()[0], 'backoffice.reviews.edit').click();
      fixture.detectChanges();
      button(rows()[0], 'backoffice.reviews.reply').click();
      fixture.detectChanges();

      expect(html().querySelectorAll('.reviews__reply-form')).toHaveLength(1);
      expect(html().querySelector('.reviews__reply-form input')).toBeNull();

      button(rows()[0], 'backoffice.reviews.edit').click();
      fixture.detectChanges();
      html().querySelector<HTMLButtonElement>('.reviews__reply-actions button[type="button"]')!.click();
      fixture.detectChanges();

      expect(edit).not.toHaveBeenCalled();
      expect(html().querySelector('.reviews__reply-form')).toBeNull();
    });
  });

  describe('answering', () => {
    const write = (text: string) => {
      const field = html().querySelector<HTMLTextAreaElement>('.reviews__reply-form textarea')!;
      field.value = text;
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
    };

    it('opens the answer under the review, starting from the one already there', async () => {
      await open([review({ reply: 'Gracias' })]);

      button(rows()[0], 'backoffice.reviews.reply').click();
      fixture.detectChanges();

      expect(html().querySelector<HTMLTextAreaElement>('.reviews__reply-form textarea')?.value).toBe('Gracias');
    });

    it('sends it trimmed, closes the form, and loads the list again', async () => {
      await open([review()]);
      button(rows()[0], 'backoffice.reviews.reply').click();
      fixture.detectChanges();
      write('  Gracias por tu opinión ');

      html().querySelector<HTMLButtonElement>('.reviews__reply-form button[type="submit"]')!.click();
      await settle();

      expect(reply).toHaveBeenCalledWith('r-1', 'Gracias por tu opinión');
      expect(success).toHaveBeenCalledWith('backoffice.reviews.reply_saved');
      expect(html().querySelector('.reviews__reply-form')).toBeNull();
    });

    it('takes the answer away when it is sent empty', async () => {
      await open([review({ reply: 'Gracias' })]);
      button(rows()[0], 'backoffice.reviews.reply').click();
      fixture.detectChanges();
      write('   ');

      html().querySelector<HTMLButtonElement>('.reviews__reply-form button[type="submit"]')!.click();
      await settle();

      expect(reply).toHaveBeenCalledWith('r-1', null);
    });

    it('closes without sending anything when cancelled', async () => {
      await open([review()]);
      button(rows()[0], 'backoffice.reviews.reply').click();
      fixture.detectChanges();

      html().querySelector<HTMLButtonElement>('.reviews__reply-actions button[type="button"]')!.click();
      fixture.detectChanges();

      expect(reply).not.toHaveBeenCalled();
      expect(html().querySelector('.reviews__reply-form')).toBeNull();
    });
  });
});
