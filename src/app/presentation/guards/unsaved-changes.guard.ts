import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { UnsavedChanges } from '../../application/state/unsaved-changes';
import { ConfirmDialogService } from '../shared/services/confirm-dialog.service';

/** Leaving a screen with edits that were not saved asks first, instead of losing them. */
export const unsavedChangesGuard: CanDeactivateFn<unknown> = () =>
  !inject(UnsavedChanges).hasUnsaved() ||
  inject(ConfirmDialogService).confirm({ titleKey: 'common.unsaved.title', messageKey: 'common.unsaved.message' });
