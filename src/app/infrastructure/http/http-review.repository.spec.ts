import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { SKIP_ERROR_NOTIFICATION, API_BASE_URL } from './api-base-url';
import { HttpReviewRepository } from './http-review.repository';

describe('HttpReviewRepository', () => {
  let http: HttpTestingController;
  let repository: HttpReviewRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }, HttpReviewRepository],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpReviewRepository);
  });

  afterEach(() => http.verify());

  it('asks for the reviews of a product by page', () => {
    repository.forProduct('p-1', { page: 2, pageSize: 10 }).subscribe();

    const request = http.expectOne((req) => req.url === '/api/products/p-1/reviews');
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('pageSize')).toBe('10');
    request.flush({});
  });

  it('asks only for the reviews with some stars when told', () => {
    repository.forProduct('p-1', { page: 1, pageSize: 10 }, 5).subscribe();

    const request = http.expectOne((req) => req.url === '/api/products/p-1/reviews');
    expect(request.request.params.get('rating')).toBe('5');
    request.flush({});
  });

  it('asks which products of an order were reviewed, quietly', () => {
    let reviewed: string[] = [];
    repository.reviewedInOrder('o-1').subscribe((ids) => (reviewed = ids));

    const request = http.expectOne('/api/orders/o-1/reviews');
    expect(request.request.context.get(SKIP_ERROR_NOTIFICATION)).toBe(true);
    request.flush({ productIds: ['p-1'] });
    expect(reviewed).toEqual(['p-1']);
  });

  it('asks for the own review quietly: a failure only leaves the form out', () => {
    repository.mine('p-1').subscribe();

    const request = http.expectOne('/api/products/p-1/reviews/mine');
    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(SKIP_ERROR_NOTIFICATION)).toBe(true);
    request.flush({ review: null, canReview: false });
  });

  it('sends the review as the customer wrote it', () => {
    repository.save('p-1', { rating: 4, title: 'Bien', comment: 'Todo ok' }).subscribe();

    const request = http.expectOne('/api/products/p-1/reviews/mine');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ rating: 4, title: 'Bien', comment: 'Todo ok' });
    request.flush({});
  });

  it('lists for the back office with the page and the visibility', () => {
    repository.list({ page: 1, pageSize: 10 }, { visibility: 'hidden' }).subscribe();

    const request = http.expectOne((req) => req.url === '/api/admin/reviews');
    expect(request.request.params.get('visibility')).toBe('hidden');
    expect(request.request.params.get('page')).toBe('1');
    request.flush({});
  });

  it('hides, shows, corrects and answers a review', () => {
    repository.setHidden('r-1', true).subscribe();
    const hide = http.expectOne('/api/admin/reviews/r-1/hidden');
    expect(hide.request.method).toBe('PUT');
    expect(hide.request.body).toEqual({ hidden: true });
    hide.flush({});

    repository.edit('r-1', { title: 'T', comment: 'C' }).subscribe();
    const edit = http.expectOne('/api/admin/reviews/r-1');
    expect(edit.request.method).toBe('PUT');
    expect(edit.request.body).toEqual({ title: 'T', comment: 'C' });
    edit.flush({});

    repository.reply('r-1', null).subscribe();
    const reply = http.expectOne('/api/admin/reviews/r-1/reply');
    expect(reply.request.body).toEqual({ reply: null });
    reply.flush({});
  });
});
