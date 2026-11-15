import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ContactInfo, ContentLanguage, ContentOverrides, SocialLinks } from '../../core/model/content.model';
import { ContentRepository } from '../../core/ports/content.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpContentRepository extends ContentRepository {
  private readonly api = inject(ApiClient);

  public getOverrides(): Observable<ContentOverrides> {
    // The shop works with its default texts if this fails, so the visitor is never bothered with an error.
    return this.api.get<ContentOverrides>('/content', {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  public save(key: string, lang: ContentLanguage, value: string): Observable<ContentOverrides> {
    return this.api.put<ContentOverrides>('/admin/content', { key, lang, value });
  }

  public getSocialLinks(): Observable<SocialLinks> {
    // Without the links the footer just leaves the section out, so the visitor is never bothered with an error.
    return this.api.get<SocialLinks>('/content/social', {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  public saveSocialLinks(links: SocialLinks): Observable<SocialLinks> {
    return this.api.put<SocialLinks>('/admin/content/social', links);
  }

  public getContact(): Observable<ContactInfo> {
    // Without the details the footer just leaves them out, so the visitor is never bothered with an error.
    return this.api.get<ContactInfo>('/content/contact', {
      context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
    });
  }

  public saveContact(contact: ContactInfo): Observable<ContactInfo> {
    return this.api.put<ContactInfo>('/admin/content/contact', contact);
  }

  public getMaintenance(): Observable<boolean> {
    // If it cannot be read the shop stays open: a visitor must never be locked out by a failed request.
    return this.api
      .get<{ enabled: boolean }>('/content/maintenance', { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) })
      .pipe(map((status) => status.enabled));
  }

  public saveMaintenance(enabled: boolean): Observable<boolean> {
    return this.api.put<{ enabled: boolean }>('/admin/content/maintenance', { enabled }).pipe(map((status) => status.enabled));
  }
}
