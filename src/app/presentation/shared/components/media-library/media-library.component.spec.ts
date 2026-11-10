import { signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef } from '@angular/material/dialog';
import { provideTransloco } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Page, PageRequest } from '../../../../core/model/page.model';
import { LibraryImage, LibraryQuery, MediaRepository, UploadedImage } from '../../../../core/ports/media.repository';
import { LanguageService } from '../../services/language.service';
import { MediaLibraryComponent } from './media-library.component';

const image = (index: number, name: string | null = `picture ${index}`): LibraryImage => ({
  url: `/api/media/library/2026/11/picture-${index}.webp`,
  name,
  bytes: 2048 * index,
  uploadedAt: '2026-11-10T12:00:00.000Z',
});

class FakeRepository extends MediaRepository {
  public all: LibraryImage[] = [];
  public requests: { request: PageRequest; query: LibraryQuery }[] = [];

  public uploadImage(): Observable<UploadedImage> {
    return of({ url: '/api/media/images/2026/11/shop.webp' });
  }
  public uploadToLibrary(): Observable<UploadedImage> {
    return of({ url: '/api/media/library/2026/11/new.webp' });
  }
  public listLibrary(request: PageRequest, query: LibraryQuery = {}): Observable<Page<LibraryImage>> {
    this.requests.push({ request, query });
    const matching = this.all.filter((item) => !query.q || (item.name ?? '').includes(query.q));
    const start = (request.page - 1) * request.pageSize;
    return of({ items: matching.slice(start, start + request.pageSize), total: matching.length, ...request });
  }
}

describe('MediaLibraryComponent', () => {
  let repository: FakeRepository;
  let fixture: ComponentFixture<MediaLibraryComponent>;
  let close: ReturnType<typeof vi.fn>;

  const settle = async () => {
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const render = async () => {
    fixture = TestBed.createComponent(MediaLibraryComponent);
    fixture.detectChanges();
    await settle();
    return fixture.nativeElement as HTMLElement;
  };
  const tiles = (element: HTMLElement) => Array.from(element.querySelectorAll('.media-library__pick'));
  const type = (input: HTMLInputElement, value: string, event = 'input') => {
    input.value = value;
    input.dispatchEvent(new Event(event));
  };
  const lastQuery = () => repository.requests[repository.requests.length - 1].query;

  beforeEach(() => {
    repository = new FakeRepository();
    close = vi.fn();
    TestBed.configureTestingModule({
      imports: [MediaLibraryComponent],
      providers: [
        provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
        { provide: MediaRepository, useValue: repository },
        { provide: MatDialogRef, useValue: { close } },
        { provide: LanguageService, useValue: { active: signal('en') } },
      ],
    });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('shows an empty notice when nothing was uploaded yet', async () => {
    const element = await render();
    expect(tiles(element)).toHaveLength(0);
    expect(element.querySelector('.media-library__empty')?.textContent).toContain('common.media_library.empty');
  });

  it('shows the pictures with their name, size and date', async () => {
    repository.all = [1, 2, 3].map((index) => image(index));
    const element = await render();
    expect(tiles(element)).toHaveLength(3);
    expect(element.querySelector('.media-library__name')?.textContent).toContain('picture 1');
    expect(element.querySelector('.media-library__meta')?.textContent).toContain('2 KB');
    expect(element.querySelector('.media-library__more')).toBeNull();
  });

  it('has no delete option', async () => {
    repository.all = [image(1)];
    const element = await render();
    expect(element.querySelector('.media-library__delete')).toBeNull();
    expect(element.textContent).not.toContain('delete_outline');
  });

  it('loads more pictures on demand and stops offering it when there are no more', async () => {
    repository.all = Array.from({ length: 30 }, (_, index) => image(index + 1));
    const element = await render();
    expect(tiles(element)).toHaveLength(24);

    (element.querySelector('.media-library__more button') as HTMLElement).click();
    await settle();

    expect(repository.requests.map((entry) => entry.request.page)).toEqual([1, 2]);
    expect(tiles(element)).toHaveLength(30);
    expect(element.querySelector('.media-library__more')).toBeNull();
  });

  it('answers with the url of the picture that is chosen', async () => {
    repository.all = [1, 2].map((index) => image(index));
    const element = await render();
    (tiles(element)[1] as HTMLElement).click();
    expect(close).toHaveBeenCalledWith(repository.all[1].url);
  });

  describe('filters', () => {
    const search = (element: HTMLElement) => element.querySelector('.media-library__search input') as HTMLInputElement;
    const dates = (element: HTMLElement) => Array.from(element.querySelectorAll<HTMLInputElement>('.media-library__date input'));

    it('asks for everything at first, without any filter', async () => {
      await render();
      expect(lastQuery()).toEqual({ q: '', from: undefined, to: undefined });
    });

    it('searches by name once the typing settles, starting again from the first page', async () => {
      repository.all = [image(1, 'summer look'), image(2, 'winter coat')];
      vi.useFakeTimers();
      const element = await render();

      type(search(element), 'summer');
      type(search(element), 'summer l');
      expect(repository.requests).toHaveLength(1);

      vi.advanceTimersByTime(300);
      await settle();

      expect(repository.requests).toHaveLength(2);
      expect(lastQuery().q).toBe('summer l');
      expect(repository.requests[1].request.page).toBe(1);
      expect(tiles(element)).toHaveLength(1);
    });

    it('filters by date range using the whole local days', async () => {
      vi.useFakeTimers();
      const element = await render();
      const [from, to] = dates(element);

      type(from, '2026-11-01', 'change');
      type(to, '2026-11-05', 'change');
      vi.advanceTimersByTime(300);
      await settle();

      expect(lastQuery()).toEqual({
        q: '',
        from: new Date(2026, 10, 1, 0, 0, 0, 0).toISOString(),
        to: new Date(2026, 10, 5, 23, 59, 59, 999).toISOString(),
      });
    });

    it('says nothing matched, and clears everything with one button', async () => {
      repository.all = [image(1, 'summer look')];
      vi.useFakeTimers();
      const element = await render();

      type(search(element), 'zzz');
      vi.advanceTimersByTime(300);
      await settle();
      expect(tiles(element)).toHaveLength(0);
      expect(element.querySelector('.media-library__empty')?.textContent).toContain('common.media_library.no_results');

      (element.querySelector('.media-library__filters button') as HTMLElement).click();
      fixture.detectChanges();
      vi.advanceTimersByTime(300);
      await settle();
      expect(lastQuery().q).toBe('');
      expect(tiles(element)).toHaveLength(1);
      expect(element.querySelector('.media-library__filters button')).toBeNull();
    });
  });
});
