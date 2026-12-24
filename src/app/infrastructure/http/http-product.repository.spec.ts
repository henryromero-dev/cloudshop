import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { beforeEach, describe, expect, it } from 'vitest';
import { ProductInput, Variant } from '../../core/model/catalog.model';
import { API_BASE_URL } from './api-base-url';
import { HttpProductRepository, toProductBody } from './http-product.repository';

const variant = (overrides: Partial<Variant> = {}): Variant => ({
  id: 'v-1',
  name: 'Tee',
  sku: 'TEE-1',
  stock: 5,
  price: 20,
  discount: 10,
  tax: 8,
  image: 'img',
  isMain: true,
  active: true,
  zIndex: 0,
  color: { id: 'c-1', name: 'Black', code: 'BLK', hex: '#000' },
  size: { id: 's-1', name: 'Small', code: 'S' },
  gender: null,
  ...overrides,
});

const input = (overrides: Partial<ProductInput> = {}): ProductInput => ({
  name: 'Tee',
  description: '',
  brand: 'Nimbus',
  weight: 1,
  freeShipping: false,
  keywords: '',
  published: true,
  featured: false,
  isNew: false,
  mainImage: '',
  categoryIds: ['cat-1'],
  variants: [variant()],
  ...overrides,
});

describe('HttpProductRepository', () => {
  let http: HttpTestingController;
  let repository: HttpProductRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        HttpProductRepository,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpProductRepository);
  });

  it('sends only the shop filters that are set', () => {
    repository
      .search({
        productName: null,
        categoryId: 'cat-1',
        colorId: null,
        sizeId: null,
        genderCode: 'F',
        orderBy: 'price-asc',
        page: 2,
        pageSize: 12,
      })
      .subscribe();

    const request = http.expectOne((req) => req.url === 'http://api.test/products');
    expect(request.request.params.keys().sort()).toEqual(['categoryId', 'genderCode', 'orderBy', 'page', 'pageSize']);
    expect(request.request.params.get('genderCode')).toBe('F');
    request.flush({ items: [], total: 0, page: 2, pageSize: 12 });
  });

  it('sends admin filters, including an explicit published=false', () => {
    repository.list({ page: 1, pageSize: 10 }, { name: '', brand: 'Nimbus', published: false }).subscribe();

    const request = http.expectOne((req) => req.url === 'http://api.test/admin/products');
    expect(request.request.params.has('name')).toBe(false);
    expect(request.request.params.get('brand')).toBe('Nimbus');
    expect(request.request.params.get('published')).toBe('false');
    request.flush({ items: [], total: 0, page: 1, pageSize: 10 });
  });

  it('maps variants to the API body: ids for color/size/gender, no read-only fields, blank id means new', () => {
    const body = toProductBody(input({ variants: [variant(), variant({ id: '', sku: 'TEE-2' })] }));

    expect(body.variants[0]).toMatchObject({ id: 'v-1', colorId: 'c-1', sizeId: 's-1', genderId: null });
    expect(body.variants[1].id).toBeUndefined();
    expect(body.variants[0]).not.toHaveProperty('isMain');
    expect(body.variants[0]).not.toHaveProperty('zIndex');
    expect(body.variants[0]).not.toHaveProperty('color');
  });

  it('creates with POST and updates with PUT, without the id in the body', () => {
    repository.save(input()).subscribe();
    const created = http.expectOne('http://api.test/admin/products');
    expect(created.request.method).toBe('POST');
    created.flush({});

    repository.save(input({ id: 'p-1' })).subscribe();
    const updated = http.expectOne('http://api.test/admin/products/p-1');
    expect(updated.request.method).toBe('PUT');
    expect(updated.request.body).not.toHaveProperty('id');
    updated.flush({});
  });

  it('turns a 404 into null instead of an error', () => {
    let result: unknown = 'unset';
    repository.getById('missing').subscribe((value) => (result = value));

    http.expectOne('http://api.test/admin/products/missing').flush({ statusCode: 404 }, { status: 404, statusText: 'Not Found' });
    expect(result).toBeNull();
  });

  describe('getPublishedById', () => {
    it('reads the public product, not the back-office one', () => {
      let result: unknown;
      repository.getPublishedById('p-1').subscribe((value) => (result = value));

      const request = http.expectOne('http://api.test/products/p-1');
      expect(request.request.method).toBe('GET');
      request.flush({ id: 'p-1', name: 'Tee' });
      expect(result).toMatchObject({ id: 'p-1' });
    });

    it('answers null when the product does not exist or is not published', () => {
      let result: unknown = 'unset';
      repository.getPublishedById('p-2').subscribe((value) => (result = value));

      http.expectOne('http://api.test/products/p-2').flush({ code: 'not_found' }, { status: 404, statusText: 'Not Found' });
      expect(result).toBeNull();
    });
  });
});
