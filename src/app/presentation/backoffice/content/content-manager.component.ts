import { ChangeDetectionStrategy, Component, computed, effect, inject, signal } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { TranslocoPipe, TranslocoService } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { ContentStore } from '../../../application/state/content.store';
import {
  CONTENT_LANGUAGES,
  CONTENT_SECTIONS,
  ContactInfo,
  ContentLanguage,
  MAX_CONTENT_LENGTH,
  SOCIAL_LABELS,
  SOCIAL_NETWORKS,
  SocialLinks,
} from '../../../core/model/content.model';
import { LoadingOverlayComponent } from '../../shared/components/loading-overlay/loading-overlay.component';
import { UnsavedChangesDirective } from '../../shared/directives/unsaved-changes.directive';
import { ContentTranslations } from '../../shared/i18n/content-translations';
import { NotificationService } from '../../shared/services/notification.service';
import { trackForm } from '../../shared/utils/form-state';

/**
 * Lets the store change the words of the header bar and the home page. Only texts: the layout never changes.
 * Each text is edited per language; saving an empty text (or pressing "restore") goes back to the default one.
 */
@Component({
  selector: 'cs-content-manager',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatButtonToggleModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslocoPipe,
    LoadingOverlayComponent,
    UnsavedChangesDirective,
  ],
  templateUrl: './content-manager.component.html',
  styleUrl: './content-manager.component.scss',
})
export class ContentManagerComponent {
  private readonly store = inject(ContentStore);
  private readonly translations = inject(ContentTranslations);
  private readonly transloco = inject(TranslocoService);
  private readonly notifications = inject(NotificationService);
  private readonly formBuilder = inject(FormBuilder);

  public readonly languages = CONTENT_LANGUAGES;
  public readonly sections = CONTENT_SECTIONS;
  public readonly maxLength = MAX_CONTENT_LENGTH;

  public readonly networks = SOCIAL_NETWORKS;
  public readonly networkLabels = SOCIAL_LABELS;
  /** One address per network. Blank leaves the network out of the footer; it is the same for every language. */
  public readonly socialForm = this.formBuilder.nonNullable.group({
    instagram: this.socialControl(),
    tiktok: this.socialControl(),
    facebook: this.socialControl(),
    pinterest: this.socialControl(),
  });
  public readonly isSavingSocial = signal(false);

  /** The store's public email and phone. Blank leaves it out of the footer; the same for every language. */
  public readonly contactForm = this.formBuilder.nonNullable.group({
    email: ['', [Validators.maxLength(254), Validators.email]],
    phone: ['', [Validators.pattern(/^$|^\+?[\d\s().-]{6,24}$/)]],
  });
  public readonly isSavingContact = signal(false);

  /** "Under construction": visitors see a notice instead of the shop, while an admin keeps seeing the shop. */
  public readonly isMaintenanceOn = this.store.maintenance;
  public readonly maintenance = this.formBuilder.nonNullable.control(false);
  public readonly isSavingMaintenance = signal(false);

  public readonly lang = signal<ContentLanguage>(this.initialLanguage());
  public readonly savingKey = signal<string | null>(null);
  /** What is being typed and not saved yet, by language and key. */
  private readonly drafts = signal<Record<string, string>>({});

  private readonly maintenanceState = trackForm(this.maintenance);
  private readonly contactState = trackForm(this.contactForm);
  private readonly socialState = trackForm(this.socialForm);
  /** A text that was typed and differs from the saved one, in any language. */
  private readonly hasDirtyTexts = computed(() =>
    Object.entries(this.drafts()).some(([slot, draft]) => {
      const [lang, ...rest] = slot.split('|');
      const key = rest.join('|');
      const saved = this.store.overrides()[lang as ContentLanguage]?.[key] ?? this.translations.defaultText(lang as ContentLanguage, key);
      return draft.trim() !== saved;
    }),
  );
  /** Anything typed on this screen and not saved yet, in any of its blocks. */
  public readonly hasUnsaved = computed(
    () => this.maintenanceState.dirty() || this.contactState.dirty() || this.socialState.dirty() || this.hasDirtyTexts(),
  );

  /** The language file has to be loaded to know the default text of each field. */
  public readonly loaded = safeResource({
    params: () => this.lang(),
    stream: ({ params }) => this.transloco.load(params),
  });
  public readonly isLoading = computed(() => this.loaded.isLoading());

  constructor() {
    effect(() => this.maintenance.reset(this.store.maintenance()));
    effect(() => {
      const contact = this.store.contact();
      this.contactForm.reset({ email: contact.email ?? '', phone: contact.phone ?? '' });
    });
    effect(() => {
      const links = this.store.socialLinks();
      this.socialForm.reset({
        instagram: links.instagram ?? '',
        tiktok: links.tiktok ?? '',
        facebook: links.facebook ?? '',
        pinterest: links.pinterest ?? '',
      });
    });
  }

  public saveMaintenance(): void {
    const enabled = this.maintenance.value;
    this.isSavingMaintenance.set(true);
    this.store.saveMaintenance(enabled).subscribe({
      next: () => {
        this.isSavingMaintenance.set(false);
        this.notifications.success(enabled ? 'backoffice.content.maintenance_saved_on' : 'backoffice.content.maintenance_saved_off');
      },
      error: () => this.isSavingMaintenance.set(false),
    });
  }

  public saveContact(): void {
    if (this.contactForm.invalid) {
      this.contactForm.markAllAsTouched();
      return;
    }
    const raw = this.contactForm.getRawValue();
    const contact: ContactInfo = { email: raw.email.trim() || null, phone: raw.phone.trim() || null };
    this.isSavingContact.set(true);
    this.store.saveContact(contact).subscribe({
      next: () => {
        this.isSavingContact.set(false);
        this.notifications.success('backoffice.content.contact_saved');
      },
      error: () => this.isSavingContact.set(false),
    });
  }

  public saveSocial(): void {
    if (this.socialForm.invalid) {
      this.socialForm.markAllAsTouched();
      return;
    }
    const raw = this.socialForm.getRawValue();
    const links = Object.fromEntries(SOCIAL_NETWORKS.map((network) => [network, raw[network].trim() || null])) as SocialLinks;
    this.isSavingSocial.set(true);
    this.store.saveSocialLinks(links).subscribe({
      next: () => {
        this.isSavingSocial.set(false);
        this.notifications.success('backoffice.content.social_saved');
      },
      error: () => this.isSavingSocial.set(false),
    });
  }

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

  /** Empty, or a full web address: the API refuses anything else. */
  private socialControl() {
    return this.formBuilder.nonNullable.control('', [Validators.maxLength(300), Validators.pattern(/^$|^https?:\/\/\S+\.\S+$/i)]);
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
