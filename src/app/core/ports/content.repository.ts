import { Observable } from 'rxjs';
import { ContentLanguage, ContentOverrides } from '../model/content.model';

export abstract class ContentRepository {
  /** What the store customized; everything else uses the default texts. */
  abstract getOverrides(): Observable<ContentOverrides>;
  /** Saves one text; a blank value restores the default. Answers with all the customized texts. */
  abstract save(key: string, lang: ContentLanguage, value: string): Observable<ContentOverrides>;
}
