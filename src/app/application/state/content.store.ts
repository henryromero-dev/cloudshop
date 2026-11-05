import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, map, of, tap } from 'rxjs';
import { ContentLanguage, ContentOverrides } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';

/** The texts the store customized from the back office. */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly repository = inject(ContentRepository);
  private readonly state = signal<ContentOverrides>({});

  public readonly overrides = this.state.asReadonly();

  /** Never fails: if the texts cannot be read the shop simply shows its default ones. */
  public load(): Observable<void> {
    return this.repository.getOverrides().pipe(
      tap((overrides) => this.state.set(overrides ?? {})),
      map(() => undefined),
      catchError(() => of(undefined)),
    );
  }

  /** Saves a text for one language; a blank value goes back to the default. */
  public save(key: string, lang: ContentLanguage, value: string): Observable<void> {
    return this.repository.save(key, lang, value).pipe(
      tap((overrides) => this.state.set(overrides ?? {})),
      map(() => undefined),
    );
  }
}
