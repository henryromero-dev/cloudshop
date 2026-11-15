import { DestroyRef, Directive, inject, input } from '@angular/core';
import { UnsavedChanges } from '../../../application/state/unsaved-changes';

/**
 * Marks the part of a screen it is on as holding unsaved edits while `csUnsavedChanges` is true: the router asks before
 * leaving for another page (see `unsavedChangesGuard`) and the browser asks before closing or reloading the tab.
 */
@Directive({
  selector: '[csUnsavedChanges]',
  standalone: true,
  host: { '(window:beforeunload)': 'warnBeforeUnload($event)' },
})
export class UnsavedChangesDirective {
  public readonly csUnsavedChanges = input.required<boolean>();

  constructor() {
    const unregister = inject(UnsavedChanges).register(() => this.csUnsavedChanges());
    inject(DestroyRef).onDestroy(unregister);
  }

  public warnBeforeUnload(event: BeforeUnloadEvent): void {
    if (this.csUnsavedChanges()) {
      event.preventDefault();
    }
  }
}
