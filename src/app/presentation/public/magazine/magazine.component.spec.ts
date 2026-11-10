import { Location } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideTransloco } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  MagazinePage,
  PublicMagazinePage,
  emptyDocument,
  newShapeElement,
  newTextElement,
} from '../../../core/model/magazine.model';
import { MagazineRepository } from '../../../core/ports/magazine.repository';
import { MagazineComponent } from './magazine.component';

class FakeRepository extends MagazineRepository {
  public pages: PublicMagazinePage[] = [];

  public listPublished(): Observable<PublicMagazinePage[]> {
    return of(this.pages);
  }
  public listAll(): Observable<MagazinePage[]> {
    return of([]);
  }
  public get(): Observable<MagazinePage> {
    return of({} as MagazinePage);
  }
  public create(): Observable<MagazinePage> {
    return of({} as MagazinePage);
  }
  public update(): Observable<MagazinePage> {
    return of({} as MagazinePage);
  }
  public delete(): Observable<void> {
    return of(undefined);
  }
}

const page = (id: string, html: string): PublicMagazinePage => ({
  id,
  title: id,
  doc: { ...emptyDocument(), elements: [{ ...newTextElement(html), id: `t-${id}` }] },
});

describe('MagazineComponent', () => {
  let repository: FakeRepository;
  let fixture: ComponentFixture<MagazineComponent>;

  const render = async (pageNumber?: string) => {
    fixture = TestBed.createComponent(MagazineComponent);
    if (pageNumber) {
      fixture.componentRef.setInput('page', pageNumber);
    }
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  beforeEach(() => {
    repository = new FakeRepository();
    TestBed.configureTestingModule({
      imports: [MagazineComponent],
      providers: [
        provideTransloco({ config: { availableLangs: ['en'], defaultLang: 'en' } }),
        { provide: MagazineRepository, useValue: repository },
        { provide: Location, useValue: { replaceState: () => undefined } },
      ],
    });
  });

  it('shows an empty notice when there are no published pages', async () => {
    const element = await render();
    expect(element.querySelector('.magazine__slide')).toBeNull();
    expect(element.querySelector('.magazine__empty')).not.toBeNull();
  });

  it('draws one slide per page, in order, each with its content', async () => {
    repository.pages = [page('a', '<p>First page</p>'), page('b', '<p>Second page</p>')];
    const element = await render();
    const slides = Array.from(element.querySelectorAll('.magazine__slide'));
    expect(slides).toHaveLength(2);
    expect(slides[0].textContent).toContain('First page');
    expect(slides[1].textContent).toContain('Second page');
    expect(element.querySelector('.magazine__empty')).toBeNull();
  });

  describe('rendering as you read', () => {
    const many = () => Array.from({ length: 8 }, (_, index) => page(`p${index}`, `<p>Page ${index + 1}</p>`));
    const drawn = (element: HTMLElement) =>
      Array.from(element.querySelectorAll('.magazine__sheet')).map((sheet) => sheet.querySelector('.magazine-page') !== null);

    it('draws only the first page and its neighbour at the start, keeping an empty frame for the rest', async () => {
      repository.pages = many();
      const element = await render();
      expect(element.querySelectorAll('.magazine__slide')).toHaveLength(8);
      expect(drawn(element)).toEqual([true, true, false, false, false, false, false, false]);
    });

    it('draws the window around the page a link asks for', async () => {
      repository.pages = many();
      const element = await render('5');
      expect(drawn(element)).toEqual([false, false, false, true, true, true, false, false]);
      expect(element.textContent).toContain('Page 5');
      expect(element.textContent).not.toContain('Page 1');
    });

    it('keeps the size of the pages it does not draw', async () => {
      const wide = page('wide', '<p>x</p>');
      wide.doc.ratio = 16 / 9;
      repository.pages = [...many().slice(0, 4), wide];
      const element = await render();
      const sheets = Array.from(element.querySelectorAll<HTMLElement>('.magazine__sheet'));
      expect(sheets[4].style.getPropertyValue('--magazine-ratio')).toBe(String(16 / 9));
      expect(sheets[4].classList.contains('magazine__sheet--wide')).toBe(true);
    });

    it('keeps a page past the end inside the magazine', async () => {
      repository.pages = many();
      const element = await render('99');
      expect(drawn(element)).toEqual([false, false, false, false, false, false, true, true]);
    });
  });

  it('draws horizontal and square pages edge to edge and vertical ones fitted to the height', async () => {
    const wide = page('wide', '<p>wide</p>');
    const square = page('square', '<p>square</p>');
    const tall = page('tall', '<p>tall</p>');
    wide.doc.ratio = 16 / 9;
    square.doc.ratio = 1;
    tall.doc.ratio = 0.75;
    repository.pages = [wide, square, tall];
    const element = await render();
    const sheets = Array.from(element.querySelectorAll('.magazine__sheet'));
    expect(sheets.map((sheet) => sheet.classList.contains('magazine__sheet--wide'))).toEqual([true, true, false]);
  });

  it('draws star and heart shapes as filled paths and the others as plain boxes', async () => {
    const shapes = (['star', 'heart', 'rect'] as const).map((kind, index) => ({
      ...newShapeElement(kind),
      id: `s${index}`,
      fill: '#e6177e',
      stroke: '#111114',
      strokeWidth: 2,
    }));
    repository.pages = [{ id: 'a', title: 'a', doc: { ...emptyDocument(), elements: shapes } }];
    const element = await render();
    const paths = Array.from(element.querySelectorAll('.magazine-page__shape path'));
    expect(paths).toHaveLength(2);
    expect(paths[0].getAttribute('fill')).toBe('#e6177e');
    expect(paths[0].getAttribute('stroke')).toBe('#111114');
    expect(paths[0].getAttribute('d')).toContain('M50 0');
    expect(paths[1].getAttribute('d')).toContain('C');
  });

  describe('animations', () => {
    const animatedPage = () => {
      const doc = {
        ...emptyDocument(),
        elements: [
          { ...newTextElement('<p>still</p>'), id: 'still' },
          { ...newTextElement('<p>moves</p>'), id: 'moves', animation: { type: 'slide-up' as const, duration: 800, delay: 250 } },
          { ...newTextElement('<p>off</p>'), id: 'off', animation: { type: 'none' as const, duration: 600, delay: 0 } },
        ],
      };
      return { id: 'a', title: 'a', doc };
    };
    const motions = (element: HTMLElement) =>
      Array.from(element.querySelectorAll<HTMLElement>('.magazine-page__motion')).map((node) => node.className.replace('magazine-page__motion', '').trim());

    it('gives the effect and its times to the elements that have one', async () => {
      repository.pages = [animatedPage()];
      const element = await render();
      expect(motions(element)).toEqual(['', 'magazine-page__motion--slide-up', '']);
      const moving = element.querySelectorAll<HTMLElement>('.magazine-page__motion')[1];
      expect(moving.style.getPropertyValue('--magazine-duration')).toBe('800ms');
      expect(moving.style.getPropertyValue('--magazine-delay')).toBe('250ms');
    });

    it('starts the page revealed when the browser cannot tell what is on screen', async () => {
      repository.pages = [animatedPage()];
      const element = await render();
      expect(element.querySelector('.magazine-page--revealed')).not.toBeNull();
    });
  });

  it('keeps the inline colour of the rich text', async () => {
    repository.pages = [page('a', '<p><span style="color: #ff2d95">pink</span></p>')];
    const element = await render();
    const span = element.querySelector('.magazine-page__text span') as HTMLElement;
    expect(span.getAttribute('style')).toContain('#ff2d95');
  });

  it('sets the stacking level of each element from its place in the page', async () => {
    const doc = {
      ...emptyDocument(),
      elements: [
        { ...newTextElement('<p>back</p>'), id: 'back' },
        { ...newTextElement('<p>front</p>'), id: 'front' },
      ],
    };
    repository.pages = [{ id: 'a', title: 'a', doc }];
    const element = await render();
    const layers = Array.from(element.querySelectorAll<HTMLElement>('.magazine-page__element')).map((node) => node.style.zIndex);
    expect(layers).toEqual(['1', '2']);
  });
});
