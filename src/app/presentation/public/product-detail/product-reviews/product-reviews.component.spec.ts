import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../../application/state/auth.store';
import { MyReview, ProductReviews, Review } from '../../../../core/model/review.model';
import { ReviewRepository } from '../../../../core/ports/review.repository';
import { LanguageService } from '../../../shared/services/language.service';
import { NotificationService } from '../../../shared/services/notification.service';
import { ProductReviewsComponent } from './product-reviews.component';

const review = (overrides: Partial<Review> = {}): Review => ({
  id: 'r-1',
  variants: [],
  authorName: 'Ana L.',
  rating: 4,
  title: 'Muy bien',
  comment: 'Llegó rápido',
  reply: null,
  repliedAt: null,
  createdAt: '2026-11-15T12:00:00.000Z',
  ...overrides,
});

const listing = (items: Review[], distribution = [0, 0, 0, 1, 0], total = items.length): ProductReviews => ({
  summary: { average: 4, count: distribution.reduce((a, b) => a + b, 0), distribution },
  reviews: { items, total, page: 1, pageSize: 10 },
});

describe('ProductReviewsComponent', () => {
  let fixture: ComponentFixture<ProductReviewsComponent>;
  let forProduct: ReturnType<typeof vi.fn>;
  let save: ReturnType<typeof vi.fn>;
  let success: ReturnType<typeof vi.fn>;
  let mine: MyReview;
  let signedIn: boolean;
  let scrollIntoView: ReturnType<typeof vi.fn>;

  const html = () => fixture.nativeElement as HTMLElement;
  const settle = async () => {
    for (let round = 0; round < 3; round++) {
      fixture.detectChanges();
      await fixture.whenStable();
      TestBed.tick();
    }
    fixture.detectChanges();
  };
  const open = async (fragment: string | null = null) => {
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        { provide: ActivatedRoute, useValue: { fragment: of(fragment) } },
        { provide: LanguageService, useValue: { active: signal('en') } },
        { provide: AuthStore, useValue: { isAuthenticated: signal(signedIn) } },
        { provide: NotificationService, useValue: { success, error: vi.fn() } },
        { provide: ReviewRepository, useValue: { forProduct, mine: () => of(mine), save } },
      ],
    });
    fixture = TestBed.createComponent(ProductReviewsComponent);
    fixture.componentRef.setInput('productId', 'p-1');
    await settle();
  };
  const type = (selector: string, value: string) => {
    const field = html().querySelector<HTMLInputElement | HTMLTextAreaElement>(selector)!;
    field.value = value;
    field.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  };
  const star = (n: number) => html().querySelectorAll<HTMLInputElement>('.star-input__radio')[n - 1];
  const publish = () => html().querySelector<HTMLButtonElement>('.reviews__form button[type="submit"]')!;

  beforeEach(() => {
    signedIn = false;
    mine = { review: null, canReview: false };
    forProduct = vi.fn(() => of(listing([review()])));
    save = vi.fn(() => of(review()));
    success = vi.fn();
    scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView as unknown as typeof Element.prototype.scrollIntoView;
  });

  describe('what everybody sees', () => {
    it('shows the average, how many reviews it comes from, and how the stars are spread', async () => {
      forProduct.mockReturnValue(of(listing([review()], [1, 0, 0, 2, 1])));
      await open();

      expect(html().querySelector('.reviews__average-value')?.textContent).toBe('4');
      expect(html().querySelector('.reviews__average .stars__count')?.textContent).toBe('(4)');
      const votes = Array.from(html().querySelectorAll('.reviews__bar-votes')).map((vote) => vote.textContent);
      expect(votes).toEqual(['1', '2', '0', '0', '1']);
      const widths = Array.from(html().querySelectorAll<HTMLElement>('.reviews__bar-fill')).map((fill) => fill.style.width);
      expect(widths[0]).toBe('25%');
      expect(widths[1]).toBe('50%');
    });

    it('lists each review with who wrote it and the answer of the store', async () => {
      forProduct.mockReturnValue(of(listing([review({ reply: 'Gracias por tu opinión' }), review({ id: 'r-2', authorName: '', title: '', comment: '' })])));
      await open();

      const items = html().querySelectorAll('.review');
      expect(items).toHaveLength(2);
      expect(items[0].querySelector('.review__author')?.textContent).toBe('Ana L.');
      expect(items[0].querySelector('.review__title')?.textContent).toBe('Muy bien');
      expect(items[0].querySelector('.review__comment')?.textContent).toBe('Llegó rápido');
      expect(items[0].querySelector('.review__badge')).toBeNull();
      expect(items[0].querySelector('.review__reply-text')?.textContent).toBe('Gracias por tu opinión');
      expect(items[1].querySelector('.review__author')?.textContent).toBe('reviews.customer');
      expect(items[1].querySelector('.review__title')).toBeNull();
      expect(items[1].querySelector('.review__reply')).toBeNull();
    });

    it('says which color and size each review is about, and nothing when there is none', async () => {
      forProduct.mockReturnValue(
        of(listing([review({ variants: [{ color: 'Negro', colorHex: '#000000', size: 'M' }] }), review({ id: 'r-2', variants: [] })])),
      );
      await open();

      const items = html().querySelectorAll('.review');
      expect(items[0].querySelector('.review__variants .variant')?.textContent?.trim()).toBe('Negro · M');
      expect(items[1].querySelector('.review__variants')).toBeNull();
    });

    it('says there are none yet, without an empty summary', async () => {
      forProduct.mockReturnValue(of(listing([], [0, 0, 0, 0, 0])));
      await open();

      expect(html().querySelector('.reviews__summary')).toBeNull();
      expect(html().textContent).toContain('reviews.none_yet');
    });

    it('shows more a page at a time, keeping what is shown, and stops offering when all are there', async () => {
      forProduct.mockImplementation((_id: string, request: { page: number }) =>
        of(listing([review({ id: `r-${request.page}` })], [0, 0, 0, 3, 0], 3)),
      );
      await open();
      expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 1, pageSize: 10 }, undefined);
      expect(html().querySelectorAll('.review')).toHaveLength(1);

      html().querySelector<HTMLButtonElement>('.reviews__more')!.click();
      await settle();
      expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 2, pageSize: 10 }, undefined);
      expect(html().querySelectorAll('.review')).toHaveLength(2);

      html().querySelector<HTMLButtonElement>('.reviews__more')!.click();
      await settle();
      expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 3, pageSize: 10 }, undefined);
      expect(Array.from(html().querySelectorAll('.review'))).toHaveLength(3);
      expect(html().querySelector('.reviews__more')).toBeNull();
    });

    it('is not limited to a hundred reviews', async () => {
      forProduct.mockImplementation((_id: string, request: { page: number }) =>
        of(listing([review({ id: `r-${request.page}` })], [0, 0, 0, 1, 0], 500)),
      );
      await open();

      for (let page = 2; page <= 12; page++) {
        html().querySelector<HTMLButtonElement>('.reviews__more')!.click();
        await settle();
      }

      expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 12, pageSize: 10 }, undefined);
      expect(html().querySelector('.reviews__more')).not.toBeNull();
    });

    it('says the reviews could not be loaded, which is not the same as having none, and tries again', async () => {
      forProduct.mockReturnValue(throwError(() => new Error('down')));
      await open();

      expect(html().textContent).toContain('reviews.load_failed');
      expect(html().textContent).not.toContain('reviews.none_yet');

      forProduct.mockReturnValue(of(listing([review()])));
      html().querySelector<HTMLButtonElement>('.reviews__more')!.click();
      await settle();

      expect(html().textContent).not.toContain('reviews.load_failed');
      expect(html().querySelectorAll('.review')).toHaveLength(1);
    });

    describe('filtering by stars', () => {
      const bar = (stars: number) => html().querySelectorAll<HTMLButtonElement>('.reviews__bar')[5 - stars];

      beforeEach(() => {
        forProduct.mockImplementation((_id: string, _request: unknown, rating?: number) =>
          of(listing([review({ id: `r-${rating ?? 'all'}`, rating: rating ?? 4 })], [1, 0, 0, 2, 1], rating ? 1 : 4)),
        );
      });

      it('has a button for each star count, off for the ones nobody gave', async () => {
        await open();

        expect(html().querySelectorAll('.reviews__bar')).toHaveLength(5);
        expect(bar(5).disabled).toBe(false);
        expect(bar(3).disabled).toBe(true);
        expect(bar(3).getAttribute('aria-label')).toBe('reviews.filter_by');
      });

      it('asks for the reviews with those stars only, keeping the summary of all of them', async () => {
        await open();

        bar(5).click();
        await settle();

        expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 1, pageSize: 10 }, 5);
        expect(bar(5).getAttribute('aria-pressed')).toBe('true');
        expect(html().querySelector('.reviews__average .stars__count')?.textContent).toBe('(4)');
        expect(html().querySelector('.reviews__filter')?.textContent).toContain('reviews.only_stars');
        expect(html().querySelectorAll('.review')).toHaveLength(1);
      });

      it('shows them all again with the same button, or with "show all"', async () => {
        await open();
        bar(5).click();
        await settle();

        bar(5).click();
        await settle();
        expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 1, pageSize: 10 }, undefined);
        expect(html().querySelector('.reviews__filter')).toBeNull();

        bar(1).click();
        await settle();
        html().querySelector<HTMLButtonElement>('.reviews__filter-clear')!.click();
        await settle();
        expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 1, pageSize: 10 }, undefined);
      });

      it('keeps the filter when showing more, and starts the list over when it changes', async () => {
        forProduct.mockImplementation((_id: string, request: { page: number }, rating?: number) =>
          of(listing([review({ id: `r-${rating}-${request.page}` })], [1, 0, 0, 2, 1], 3)),
        );
        await open();
        bar(5).click();
        await settle();

        html().querySelector<HTMLButtonElement>('.reviews__more')!.click();
        await settle();
        expect(forProduct).toHaveBeenLastCalledWith('p-1', { page: 2, pageSize: 10 }, 5);
        expect(html().querySelectorAll('.review')).toHaveLength(2);

        bar(4).click();
        await settle();
        expect(html().querySelectorAll('.review')).toHaveLength(1);
      });

      it('says so when nothing has those stars, which is not the same as having no reviews', async () => {
        forProduct.mockImplementation((_id: string, _request: unknown, rating?: number) =>
          of(listing(rating ? [] : [review()], [1, 0, 0, 2, 1], rating ? 0 : 4)),
        );
        await open();

        bar(5).click();
        await settle();

        expect(html().textContent).toContain('reviews.none_with_rating');
        expect(html().textContent).not.toContain('reviews.none_yet');
        expect(html().querySelector('.reviews__summary')).not.toBeNull();
      });
    });

    it('lands on the reviews when it comes from "review this product" in an order', async () => {
      await open('reviews');

      expect(scrollIntoView).toHaveBeenCalledOnce();
    });

    it('stays where it is without that fragment', async () => {
      await open();

      expect(scrollIntoView).not.toHaveBeenCalled();
    });
  });

  describe('who can write one', () => {
    it('is told that only buyers can, when they are not signed in', async () => {
      await open();

      expect(html().querySelector('.reviews__form')).toBeNull();
      expect(html().querySelector('.reviews__note')?.textContent).toContain('reviews.only_buyers');
    });

    it('is told the same when signed in but the product did not arrive', async () => {
      signedIn = true;
      await open();

      expect(html().querySelector('.reviews__form')).toBeNull();
      expect(html().querySelector('.reviews__note')?.textContent).toContain('reviews.only_buyers');
    });

    it('is told nothing, and has no form, once it has written its review', async () => {
      signedIn = true;
      mine = { review: review(), canReview: false };
      await open();

      expect(html().querySelector('.reviews__form')).toBeNull();
      expect(html().querySelector('.reviews__note')).toBeNull();
    });
  });

  describe('writing one', () => {
    beforeEach(() => {
      signedIn = true;
      mine = { review: null, canReview: true };
    });

    it('cannot be published without choosing the stars', async () => {
      await open();
      type('.reviews__form input[type="text"]', 'Solo título');

      expect(publish().disabled).toBe(true);
    });

    it('can be published with the stars alone', async () => {
      await open();
      star(5).click();
      fixture.detectChanges();

      expect(publish().disabled).toBe(false);
    });

    it('sends the stars, the title and the comment trimmed, thanks the customer, and loads what is shown again', async () => {
      await open();
      star(4).click();
      type('.reviews__form input[type="text"]', '  Muy bien ');
      type('.reviews__form textarea', ' Llegó rápido ');
      const calls = forProduct.mock.calls.length;

      publish().click();
      await settle();

      expect(save).toHaveBeenCalledWith('p-1', { rating: 4, title: 'Muy bien', comment: 'Llegó rápido' });
      expect(success).toHaveBeenCalledWith('reviews.saved');
      expect(forProduct.mock.calls.length).toBeGreaterThan(calls);
    });

    it('offers the form again for a new purchase, even with a review of an earlier one', async () => {
      mine = { review: review(), canReview: true };
      await open();

      expect(html().querySelector('.reviews__form')).not.toBeNull();
      expect(publish().disabled).toBe(true);
    });

    it('warns that it cannot be changed once published', async () => {
      await open();

      expect(html().querySelector('.reviews__form')?.textContent).toContain('reviews.once_hint');
    });

    it('asks again whether it can still write when the server refuses', async () => {
      await open();
      star(5).click();
      fixture.detectChanges();
      save.mockReturnValue(throwError(() => new Error('review_already_written')));
      mine = { review: review(), canReview: false };

      publish().click();
      await settle();

      expect(html().querySelector('.reviews__form')).toBeNull();
    });

    it('counts the letters of the comment', async () => {
      await open();
      type('.reviews__form textarea', 'hola');

      expect(html().querySelector('.reviews__form mat-hint')?.textContent).toContain('4 / 2000');
    });
  });

});
