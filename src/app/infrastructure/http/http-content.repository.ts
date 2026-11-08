import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { ContentLanguage, ContentOverrides, SocialLinks } from '../../core/model/content.model';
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
}
