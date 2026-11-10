import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { emptyDocument } from '../../core/model/magazine.model';
import { API_BASE_URL } from './api-base-url';
import { HttpMagazineRepository } from './http-magazine.repository';

describe('HttpMagazineRepository', () => {
  let http: HttpTestingController;
  let repository: HttpMagazineRepository;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: '/api' },
        HttpMagazineRepository,
      ],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpMagazineRepository);
  });

  afterEach(() => http.verify());

  it('reads the published pages and unwraps them', () => {
    const pages = [{ id: 'a', title: 'One', doc: emptyDocument() }];
    let result: unknown;
    repository.listPublished().subscribe((value) => (result = value));

    const request = http.expectOne('/api/magazine');
    expect(request.request.method).toBe('GET');
    request.flush({ pages });
    expect(result).toEqual(pages);
  });

  it('lists every page for the back office', () => {
    repository.listAll().subscribe();
    const request = http.expectOne('/api/admin/magazine/pages');
    expect(request.request.method).toBe('GET');
    request.flush([]);
  });

  it('reads one page', () => {
    repository.get('p-1').subscribe();
    http.expectOne('/api/admin/magazine/pages/p-1').flush({});
  });

  it('creates a page with its title', () => {
    repository.create('Cover').subscribe();
    const request = http.expectOne('/api/admin/magazine/pages');
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ title: 'Cover' });
    request.flush({});
  });

  it('sends only the changes of an update', () => {
    repository.update('p-1', { published: true }).subscribe();
    const request = http.expectOne('/api/admin/magazine/pages/p-1');
    expect(request.request.method).toBe('PUT');
    expect(request.request.body).toEqual({ published: true });
    request.flush({});
  });

  it('deletes a page', () => {
    repository.delete('p-1').subscribe();
    const request = http.expectOne('/api/admin/magazine/pages/p-1');
    expect(request.request.method).toBe('DELETE');
    request.flush(null);
  });
});
