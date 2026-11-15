import { Observable } from 'rxjs';
import { ContactInfo, ContentLanguage, ContentOverrides, SocialLinks } from '../model/content.model';

export abstract class ContentRepository {
  /** What the store customized; everything else uses the default texts. */
  abstract getOverrides(): Observable<ContentOverrides>;
  /** Saves one text; a blank value restores the default. Answers with all the customized texts. */
  abstract save(key: string, lang: ContentLanguage, value: string): Observable<ContentOverrides>;
  /** The footer's social links. They do not depend on the language. */
  abstract getSocialLinks(): Observable<SocialLinks>;
  /** Replaces all the links; a blank one removes that network from the footer. */
  abstract saveSocialLinks(links: SocialLinks): Observable<SocialLinks>;
  /** The store's public email and phone. */
  abstract getContact(): Observable<ContactInfo>;
  /** Replaces both; a blank one removes it from the footer. */
  abstract saveContact(contact: ContactInfo): Observable<ContactInfo>;
  /** Whether the storefront is "under construction" for visitors. */
  abstract getMaintenance(): Observable<boolean>;
  abstract saveMaintenance(enabled: boolean): Observable<boolean>;
}
