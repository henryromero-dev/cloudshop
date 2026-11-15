import { Injectable } from '@angular/core';

/**
 * Which parts of the screen hold edits that were not saved. A part registers while it is on screen (see
 * `UnsavedChangesDirective`), and leaving the page asks the registry instead of knowing about each screen.
 */
@Injectable({ providedIn: 'root' })
export class UnsavedChanges {
  private readonly sources = new Set<() => boolean>();

  /** Returns the function that stops it. */
  public register(source: () => boolean): () => void {
    this.sources.add(source);
    return () => this.sources.delete(source);
  }

  public hasUnsaved(): boolean {
    return [...this.sources].some((source) => source());
  }
}
