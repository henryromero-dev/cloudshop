import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot } from '@angular/router';
import { Observable, firstValueFrom, of } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { UnsavedChanges } from '../../application/state/unsaved-changes';
import { ConfirmDialogService } from '../shared/services/confirm-dialog.service';
import { unsavedChangesGuard } from './unsaved-changes.guard';

describe('unsavedChangesGuard', () => {
  let answer: boolean;
  let confirm: ReturnType<typeof vi.fn>;
  let unsaved: UnsavedChanges;

  const leave = () =>
    TestBed.runInInjectionContext(() => unsavedChangesGuard({}, {} as ActivatedRouteSnapshot, {} as RouterStateSnapshot, {} as RouterStateSnapshot));

  beforeEach(() => {
    answer = true;
    confirm = vi.fn((): Observable<boolean> => of(answer));
    TestBed.configureTestingModule({ providers: [{ provide: ConfirmDialogService, useValue: { confirm } }] });
    unsaved = TestBed.inject(UnsavedChanges);
  });

  it('lets the user leave a screen with nothing to lose, without asking', () => {
    expect(leave()).toBe(true);

    unsaved.register(() => false);
    expect(leave()).toBe(true);
    expect(confirm).not.toHaveBeenCalled();
  });

  it('asks before leaving with unsaved edits, and leaves only if the user agrees', async () => {
    unsaved.register(() => true);

    expect(await firstValueFrom(leave() as Observable<boolean>)).toBe(true);
    expect(confirm).toHaveBeenCalledWith({ titleKey: 'common.unsaved.title', messageKey: 'common.unsaved.message' });

    answer = false;
    expect(await firstValueFrom(leave() as Observable<boolean>)).toBe(false);
  });

  it('asks when any one part of the screen has edits, however many there are', () => {
    unsaved.register(() => false);
    unsaved.register(() => true);
    leave();

    expect(confirm).toHaveBeenCalledOnce();
  });
});
