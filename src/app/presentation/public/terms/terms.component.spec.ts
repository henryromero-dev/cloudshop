import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { describe, expect, it } from 'vitest';
import { TermsComponent } from './terms.component';

type Terms = { title: string; updated: string; intro: string; accept_prefix: string; link: string; accept_required: string; sections: Record<string, { title: string; body: string }> };

const LANGUAGES = ['es', 'en', 'fr', 'pt'];
const terms = (lang: string): Terms =>
  (JSON.parse(readFileSync(join(process.cwd(), 'public/assets/i18n', `${lang}.json`), 'utf8')) as { public: { terms: Terms } }).public.terms;

describe('Terms and conditions', () => {
  it('has the same clauses, in the same order, in every language, none of them empty', () => {
    const spanish = terms('es');
    const ids = Object.keys(spanish.sections);
    expect(ids.length).toBeGreaterThanOrEqual(10);

    for (const lang of LANGUAGES) {
      const current = terms(lang);
      expect(Object.keys(current.sections), lang).toEqual(ids);
      for (const text of [current.title, current.updated, current.intro, current.accept_prefix, current.link, current.accept_required]) {
        expect(text.trim().length, `${lang} text`).toBeGreaterThan(0);
      }
      for (const [id, clause] of Object.entries(current.sections)) {
        expect(clause.title.trim().length, `${lang}.${id}.title`).toBeGreaterThan(0);
        expect(clause.body.trim().length, `${lang}.${id}.body`).toBeGreaterThan(40);
      }
    }
  });

  it('draws every clause of the page, in order, with its title and its text', () => {
    const spanish = terms('es');
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { es: { public: { terms: spanish, checkout: { back_to_shop: 'Volver' } } } },
          translocoConfig: { availableLangs: ['es'], defaultLang: 'es' },
        }),
      ],
      providers: [provideRouter([])],
    });
    const fixture = TestBed.createComponent(TermsComponent);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('h1')?.textContent).toContain(spanish.title);
    const headings = Array.from(root.querySelectorAll('h2')).map((heading) => heading.textContent?.trim());
    expect(headings).toEqual(Object.values(spanish.sections).map((clause) => clause.title));
    expect(root.textContent).toContain(spanish.sections['returns'].body);
  });
});
