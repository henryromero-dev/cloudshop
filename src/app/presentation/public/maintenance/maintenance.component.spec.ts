import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Meta } from '@angular/platform-browser';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthStore } from '../../../application/state/auth.store';
import { MaintenanceComponent } from './maintenance.component';

describe('MaintenanceComponent', () => {
  const isAdmin = signal(false);
  let navigateByUrl: ReturnType<typeof vi.fn>;

  const open = async (returnUrl?: string) => {
    const fixture = TestBed.createComponent(MaintenanceComponent);
    if (returnUrl !== undefined) fixture.componentRef.setInput('returnUrl', returnUrl);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };

  beforeEach(() => {
    isAdmin.set(false);
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [provideRouter([]), { provide: AuthStore, useValue: { isAdmin } }],
    });
    navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;
  });

  it('shows a visitor the notice and keeps them there', async () => {
    const fixture = await open('/shop');

    expect(fixture.nativeElement.textContent).toContain('public.maintenance.title');
    expect(fixture.nativeElement.textContent).toContain('public.maintenance.message');
    expect(navigateByUrl).not.toHaveBeenCalled();
  });

  it('sends an admin on to the page they were going to', async () => {
    isAdmin.set(true);

    await open('/shop?g=F');

    expect(navigateByUrl).toHaveBeenCalledWith('/shop?g=F');
  });

  it('sends an admin to the home when there is no page to go back to', async () => {
    isAdmin.set(true);

    await open();

    expect(navigateByUrl).toHaveBeenCalledWith('/');
  });

  it('never follows an address that leaves the site, or that points to this same page', async () => {
    isAdmin.set(true);

    for (const unsafe of ['https://evil.example/', '//evil.example/', '/maintenance', '/maintenance?returnUrl=%2F']) {
      navigateByUrl.mockClear();
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
        providers: [provideRouter([]), { provide: AuthStore, useValue: { isAdmin } }],
      });
      navigateByUrl = vi.spyOn(TestBed.inject(Router), 'navigateByUrl').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;

      await open(unsafe);

      expect(navigateByUrl, unsafe).toHaveBeenCalledWith('/');
    }
  });

  it('asks search engines not to index the notice, and stops asking once it is gone', async () => {
    const meta = TestBed.inject(Meta);
    const fixture = await open();
    expect(meta.getTag('name="robots"')?.content).toBe('noindex');

    fixture.destroy();

    expect(meta.getTag('name="robots"')).toBeNull();
  });
});
