import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { API_BASE_URL } from './api-base-url';
import { HttpMediaRepository } from './http-media.repository';

describe('HttpMediaRepository', () => {
  let http: HttpTestingController;
  let repository: HttpMediaRepository;
  const file = new File(['x'], 'photo.png', { type: 'image/png' });

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: '/api' }, HttpMediaRepository],
    });
    http = TestBed.inject(HttpTestingController);
    repository = TestBed.inject(HttpMediaRepository);
  });

  afterEach(() => http.verify());

  it('uploads the file for the shop in the "file" field', () => {
    repository.uploadImage(file).subscribe();
    const request = http.expectOne('/api/admin/media/images');
    expect(request.request.method).toBe('POST');
    expect((request.request.body as FormData).get('file')).toBeInstanceOf(File);
    request.flush({ url: '/api/media/images/2026/11/a.webp' });
  });

  it('uploads the file to the library, keeping its name', () => {
    repository.uploadToLibrary(file).subscribe();
    const request = http.expectOne('/api/admin/media/library');
    expect(request.request.method).toBe('POST');
    expect(((request.request.body as FormData).get('file') as File).name).toBe('photo.png');
    request.flush({ url: '/api/media/library/2026/11/photo-a.webp' });
  });

  it('lists the library by page', () => {
    repository.listLibrary({ page: 2, pageSize: 24 }).subscribe();
    const request = http.expectOne('/api/admin/media/library?page=2&pageSize=24');
    expect(request.request.method).toBe('GET');
    request.flush({ items: [], total: 0, page: 2, pageSize: 24 });
  });

  it('sends the name and the dates as filters, and leaves empty ones out', () => {
    repository
      .listLibrary({ page: 1, pageSize: 24 }, { q: 'summer', from: '2026-11-01T03:00:00.000Z', to: '' })
      .subscribe();
    const request = http.expectOne(
      (candidate) =>
        candidate.url === '/api/admin/media/library' &&
        candidate.params.get('q') === 'summer' &&
        candidate.params.get('from') === '2026-11-01T03:00:00.000Z' &&
        !candidate.params.has('to'),
    );
    request.flush({ items: [], total: 0, page: 1, pageSize: 24 });
  });
});
