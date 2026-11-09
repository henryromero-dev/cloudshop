import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it } from 'vitest';
import { CookieConsentService } from '../../services/cookie-consent.service';
import { CookieBannerComponent } from './cookie-banner.component';

describe('CookieBannerComponent', () => {
  let consent: CookieConsentService;

  const open = async () => {
    const fixture = TestBed.createComponent(CookieBannerComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };
  const banner = (fixture: Awaited<ReturnType<typeof open>>) =>
    fixture.nativeElement.querySelector('.cookie-banner:not([hidden])');
  const button = (fixture: Awaited<ReturnType<typeof open>>, key: string) =>
    Array.from<HTMLButtonElement>(fixture.nativeElement.querySelectorAll('button')).find((item) =>
      item.textContent?.includes(key),
    );

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      imports: [
        TranslocoTestingModule.forRoot({
          langs: { en: {} },
          translocoConfig: { availableLangs: ['en'], defaultLang: 'en' },
        }),
      ],
      providers: [provideRouter([])],
    });
    consent = TestBed.inject(CookieConsentService);
  });

  it('shows while the visitor has not decided, and offers the three choices', async () => {
    const fixture = await open();

    expect(banner(fixture)).not.toBeNull();
    expect(button(fixture, 'public.cookies.customize')).toBeDefined();
    expect(button(fixture, 'public.cookies.reject')).toBeDefined();
    expect(button(fixture, 'public.cookies.accept_all')).toBeDefined();
  });

  it('accepting everything allows analytics and hides the banner', async () => {
    const fixture = await open();

    button(fixture, 'public.cookies.accept_all')!.click();
    fixture.detectChanges();

    expect(consent.analyticsAllowed()).toBe(true);
    expect(banner(fixture)).toBeNull();
  });

  it('refusing keeps analytics off and hides the banner', async () => {
    const fixture = await open();

    button(fixture, 'public.cookies.reject')!.click();
    fixture.detectChanges();

    expect(consent.decided()).toBe(true);
    expect(consent.analyticsAllowed()).toBe(false);
    expect(banner(fixture)).toBeNull();
  });

  it('lets the visitor pick the categories, with the necessary one locked on', async () => {
    const fixture = await open();

    button(fixture, 'public.cookies.customize')!.click();
    fixture.detectChanges();
    const toggles = fixture.nativeElement.querySelectorAll('mat-slide-toggle');
    expect(toggles).toHaveLength(2);
    expect((toggles[0].querySelector('button') as HTMLButtonElement).disabled).toBe(true);

    (toggles[1].querySelector('button') as HTMLButtonElement).click();
    fixture.detectChanges();
    button(fixture, 'public.cookies.save')!.click();
    fixture.detectChanges();

    expect(consent.analyticsAllowed()).toBe(true);
    expect(banner(fixture)).toBeNull();
  });

  it('stays hidden for a visitor who already decided, until they ask to review', async () => {
    consent.rejectOptional();
    const fixture = await open();
    expect(banner(fixture)).toBeNull();

    consent.review();
    fixture.detectChanges();
    expect(banner(fixture)).not.toBeNull();
    expect(fixture.nativeElement.querySelectorAll('mat-slide-toggle')).toHaveLength(2);
  });
});
