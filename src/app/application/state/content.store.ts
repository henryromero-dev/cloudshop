import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, tap } from 'rxjs';
import { ContentLanguage, ContentOverrides, NO_SOCIAL_LINKS, SocialLinks } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';

/** The texts the store customized from the back office. */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly repository = inject(ContentRepository);
  private readonly state = signal<ContentOverrides>({});

  private readonly social = signal<SocialLinks>(NO_SOCIAL_LINKS);

  public readonly overrides = this.state.asReadonly();
  public readonly socialLinks = this.social.asReadonly();

  /**
   * Never fails: if the texts cannot be read the shop simply shows its default ones, and if the social links cannot be
   * read the footer leaves them out. Each one is read on its own, so one failing does not lose the other.
   */
  public load(): Observable<void> {
    return forkJoin([
      this.repository.getOverrides().pipe(catchError(() => of(null))),
      this.repository.getSocialLinks().pipe(catchError(() => of(null))),
    ]).pipe(
      tap(([overrides, links]) => {
        this.state.set(overrides ?? {});
        this.social.set(links ?? NO_SOCIAL_LINKS);
      }),
      map(() => undefined),
    );
  }

  /** Saves a text for one language; a blank value goes back to the default. */
  public save(key: string, lang: ContentLanguage, value: string): Observable<void> {
    return this.repository.save(key, lang, value).pipe(
      tap((overrides) => this.state.set(overrides ?? {})),
      map(() => undefined),
    );
  }

  /** Replaces the footer's links; a blank one removes that network. */
  public saveSocialLinks(links: SocialLinks): Observable<void> {
    return this.repository.saveSocialLinks(links).pipe(
      tap((saved) => this.social.set(saved)),
      map(() => undefined),
    );
  }
}
