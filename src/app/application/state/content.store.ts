import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, forkJoin, map, of, tap } from 'rxjs';
import { ContactInfo, ContentLanguage, ContentOverrides, NO_CONTACT, NO_SOCIAL_LINKS, SocialLinks } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';

/** The texts the store customized from the back office. */
@Injectable({ providedIn: 'root' })
export class ContentStore {
  private readonly repository = inject(ContentRepository);
  private readonly state = signal<ContentOverrides>({});

  private readonly social = signal<SocialLinks>(NO_SOCIAL_LINKS);
  private readonly contactState = signal<ContactInfo>(NO_CONTACT);
  private readonly maintenanceState = signal(false);

  public readonly overrides = this.state.asReadonly();
  public readonly socialLinks = this.social.asReadonly();
  public readonly contact = this.contactState.asReadonly();
  /** True while the storefront is "under construction": visitors see a notice instead of the shop. */
  public readonly maintenance = this.maintenanceState.asReadonly();

  /**
   * Never fails: if the texts cannot be read the shop simply shows its default ones, and if the social links cannot be
   * read the footer leaves them out. Each one is read on its own, so one failing does not lose the others.
   */
  public load(): Observable<void> {
    return forkJoin([
      this.repository.getOverrides().pipe(catchError(() => of(null))),
      this.repository.getSocialLinks().pipe(catchError(() => of(null))),
      this.repository.getContact().pipe(catchError(() => of(null))),
      // If it cannot be read the shop stays open: a failed request must never lock customers out.
      this.repository.getMaintenance().pipe(catchError(() => of(false))),
    ]).pipe(
      tap(([overrides, links, contact, maintenance]) => {
        this.state.set(overrides ?? {});
        this.social.set(links ?? NO_SOCIAL_LINKS);
        this.contactState.set(contact ?? NO_CONTACT);
        this.maintenanceState.set(maintenance);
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

  /** Replaces the footer's email and phone; a blank one removes it. */
  public saveContact(contact: ContactInfo): Observable<void> {
    return this.repository.saveContact(contact).pipe(
      tap((saved) => this.contactState.set(saved)),
      map(() => undefined),
    );
  }

  /** Turns the "under construction" mode on or off. */
  public saveMaintenance(enabled: boolean): Observable<void> {
    return this.repository.saveMaintenance(enabled).pipe(
      tap((saved) => this.maintenanceState.set(saved)),
      map(() => undefined),
    );
  }
}
