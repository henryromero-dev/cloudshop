import { ApplicationRef, Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { TranslocoTestingModule } from '@jsverse/transloco';
import { Observable, of } from 'rxjs';
import { vi } from 'vitest';
import { UnsavedChanges } from '../../application/state/unsaved-changes';
import { MediaRepository } from '../../core/ports/media.repository';
import { ConfirmDialogService } from '../shared/services/confirm-dialog.service';
import { LanguageService } from '../shared/services/language.service';
import { NotificationService } from '../shared/services/notification.service';

/** What a test of a back-office form can steer and look at, with everything the form talks to replaced by stand-ins. */
export interface FormScreen {
  navigate: ReturnType<typeof vi.fn>;
  notifications: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };
  confirm: ReturnType<typeof vi.fn>;
  unsaved: UnsavedChanges;
  /** Waits for what the screen asked of the server to arrive and be shown. */
  settle: () => Promise<void>;
}

export function configureFormScreen(providers: Provider[] = []): FormScreen {
  const notifications = { success: vi.fn(), error: vi.fn() };
  const confirm = vi.fn((): Observable<boolean> => of(true));
  TestBed.configureTestingModule({
    imports: [TranslocoTestingModule.forRoot({ langs: { en: {} }, translocoConfig: { availableLangs: ['en'], defaultLang: 'en' } })],
    providers: [
      provideRouter([]),
      { provide: NotificationService, useValue: notifications },
      { provide: ConfirmDialogService, useValue: { confirm } },
      { provide: LanguageService, useValue: { active: signal('en') } },
      { provide: MediaRepository, useValue: {} },
      ...providers,
    ],
  });
  const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true) as unknown as ReturnType<typeof vi.fn>;
  const settle = async () => {
    TestBed.tick();
    await TestBed.inject(ApplicationRef).whenStable();
    TestBed.tick();
  };
  return { navigate, notifications, confirm, unsaved: TestBed.inject(UnsavedChanges), settle };
}

/** Types into a field the way a person does, so the form notices it. */
export function typeInto(field: HTMLInputElement | HTMLTextAreaElement, value: string): void {
  field.value = value;
  field.dispatchEvent(new Event('input'));
}
