import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { ContentStore } from '../../../application/state/content.store';
import {
  CONTENT_LANGUAGES,
  CONTENT_SECTIONS,
  ContentLanguage,
  MAX_CONTENT_LENGTH,
} from '../../../core/model/content.model';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { ContentTranslations } from '../../shared/i18n/content-translations';
import { NotificationService } from '../../shared/services/notification.service';

/**
 * Lets the store change the words of the header bar and the home page. Only texts: the layout never changes.
 * Each text is edited per language; saving an empty text (or pressing "restore") goes back to the default one.
 */
@Component({
  selector: 'cs-content-manager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    LoadingOverlayComponent,
  ],
  templateUrl: './content-manager.component.html',
  styleUrl: './content-manager.component.scss',
})
export class ContentManagerComponent {
  private readonly store = inject(ContentStore);
  private readonly translations = inject(ContentTranslations);
  private readonly transloco = inject(TranslocoService);
  private readonly notifications = inject(NotificationService);

  public readonly languages = CONTENT_LANGUAGES;
  public readonly sections = CONTENT_SECTIONS;
  public readonly maxLength = MAX_CONTENT_LENGTH;

  public readonly lang = signal<ContentLanguage>(this.initialLanguage());
  public readonly savingKey = signal<string | null>(null);
  /** What is being typed and not saved yet, by language and key. */
  private readonly drafts = signal<Record<string, string>>({});

  /** The language file has to be loaded to know the default text of each field. */
  public readonly loaded = safeResource({
    params: () => this.lang(),
    stream: ({ params }) => this.transloco.load(params),
  });
  public readonly isLoading = computed(() => this.loaded.isLoading());

  public valueOf(key: string): string {
    const draft = this.drafts()[this.slot(key)];
    return draft ?? this.savedText(key);
  }

  public defaultOf(key: string): string {
    this.loaded.value();
    return this.translations.defaultText(this.lang(), key);
  }

  public isCustomized(key: string): boolean {
    return this.customText(key) !== undefined;
  }

  public isDirty(key: string): boolean {
    const draft = this.drafts()[this.slot(key)];
    return draft !== undefined && draft.trim() !== this.savedText(key);
  }

  public edit(key: string, value: string): void {
    this.drafts.update((drafts) => ({ ...drafts, [this.slot(key)]: value }));
  }

  public save(key: string): void {
    this.persist(key, this.valueOf(key).trim(), 'backoffice.content.saved');
  }

  public restore(key: string): void {
    this.persist(key, '', 'backoffice.content.restored');
  }

  private persist(key: string, text: string, messageKey: string): void {
    const lang = this.lang();
    // Typing exactly the default text is the same as not customizing it.
    const value = text === this.defaultOf(key) ? '' : text;
    this.savingKey.set(key);
    this.store.save(key, lang, value).subscribe({
      next: () => {
        this.savingKey.set(null);
        this.drafts.update(({ [this.slot(key, lang)]: _discarded, ...rest }) => rest);
        this.notifications.success(messageKey);
      },
      error: () => this.savingKey.set(null),
    });
  }

  private customText(key: string): string | undefined {
    return this.store.overrides()[this.lang()]?.[key];
  }

  private savedText(key: string): string {
    return this.customText(key) ?? this.defaultOf(key);
  }

  private slot(key: string, lang: ContentLanguage = this.lang()): string {
    return `${lang}|${key}`;
  }

  private initialLanguage(): ContentLanguage {
    const active = this.transloco.getActiveLang();
    return (CONTENT_LANGUAGES as readonly string[]).includes(active) ? (active as ContentLanguage) : 'es';
  }
}
