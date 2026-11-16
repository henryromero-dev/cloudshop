import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL, SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { HttpWishlistRepository } from './http-wishlist.repository';

describe('HttpWishlistRepository', () => {
  let http: HttpTestingController;
  let repository: HttpWishlistRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }, HttpWishlistRepository],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpWishlistRepository);
  });

  afterEach(() => http.verify());

  it('reads the saved products quietly: a failure only leaves the hearts empty', () => {
    let products: unknown[] = [];
    repository.list().subscribe((list) => (products = list));

    const request = http.expectOne('/api/wishlist');
    expect(request.request.method).toBe('GET');
    expect(request.request.context.get(SKIP_ERROR_NOTIFICATION)).toBe(true);
    request.flush([{ id: 'p-1' }]);
    expect(products).toEqual([{ id: 'p-1' }]);
  });

  it('saves a product', () => {
    let done = false;
    repository.add('p-1').subscribe(() => (done = true));

    const request = http.expectOne('/api/wishlist/p-1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toBeNull();
    request.flush(null, { status: 204, statusText: 'No Content' });
    expect(done).toBe(true);
  });

  it('removes a product', () => {
    repository.remove('p-1').subscribe();

    const request = http.expectOne('/api/wishlist/p-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null, { status: 204, statusText: 'No Content' });
  });
});
