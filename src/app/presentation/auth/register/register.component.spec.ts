import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthRepository } from '../../../core/ports/auth.repository';
import { SessionStoragePort } from '../../../core/ports/token-storage.port';
import { RegisterComponent } from './register.component';

const session = { accessToken: 't', user: { id: 'u1', username: 'ana', displayName: 'Ana', email: '', role: 'customer' as const } };

describe('RegisterComponent', () => {
  let register: ReturnType<typeof vi.fn>;

  const open = async () => {
    const fixture = TestBed.createComponent(RegisterComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  const fill = (fixture: Awaited<ReturnType<typeof open>>, acceptTerms: boolean) =>
    fixture.componentInstance.form.setValue({ username: 'ana', displayName: '', email: '', password: 'secret-pass-1', acceptTerms });

  const submit = async (fixture: Awaited<ReturnType<typeof open>>) => {
    (fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement).click();
    await fixture.whenStable();
  };

  beforeEach(() => {
    register = vi.fn(() => of(session));
    TestBed.configureTestingModule({
      imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
      providers: [
        provideRouter([]),
        { provide: AuthRepository, useValue: { register, login: vi.fn(), getConfig: () => of({ captchaSiteKey: null }) } },
        { provide: SessionStoragePort, useValue: { read: () => null, write: () => undefined, clear: () => undefined, onExternalChange: () => () => undefined } },
      ],
    });
  });

  it('does not create the account until the terms are accepted, and says why', async () => {
    const fixture = await open();
    fill(fixture, false);

    await submit(fixture);
    fixture.detectChanges();

    expect(register).not.toHaveBeenCalled();
    expect(fixture.nativeElement.textContent).toContain('public.terms.accept_required');
  });

  it('creates the account once the terms are accepted, without sending the acceptance to the API', async () => {
    const fixture = await open();
    fill(fixture, true);

    await submit(fixture);

    expect(register).toHaveBeenCalledOnce();
    expect(register.mock.calls[0][0]).not.toHaveProperty('acceptTerms');
    expect(register.mock.calls[0][0]).toMatchObject({ username: 'ana', password: 'secret-pass-1' });
  });
});
