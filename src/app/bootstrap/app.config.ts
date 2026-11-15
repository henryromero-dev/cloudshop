import { provideHttpClient, withFetch, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  provideAppInitializer,
  inject,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { MAT_FORM_FIELD_DEFAULT_OPTIONS } from '@angular/material/form-field';
import { provideRouter, withComponentInputBinding, withPreloading } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TranslocoService } from '@jsverse/transloco';
import { environment } from '../../environments/environment';
import { provideAdapters } from '../infrastructure/providers/adapters.providers';
import { ContentStore } from '../application/state/content.store';
import { ContentTranslations } from '../presentation/shared/i18n/content-translations';
import { provideAppTransloco } from '../presentation/shared/i18n/transloco.providers';
import { routes } from './app.routes';
import { AppPreloadStrategy } from './preload-strategy';
import { authInterceptor, errorInterceptor } from './http.interceptors';
import { provideClientHydration, withEventReplay } from '@angular/platform-browser';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideRouter(routes, withComponentInputBinding(), withPreloading(AppPreloadStrategy)),
    provideHttpClient(withFetch(), withInterceptors([authInterceptor, errorInterceptor])),
    provideAppTransloco(),
    { provide: MAT_FORM_FIELD_DEFAULT_OPTIONS, useValue: { appearance: 'outline' } },
    provideAdapters(environment.apiUrl),
    provideAppInitializer(() => {
      const transloco = inject(TranslocoService);
      const content = inject(ContentStore);
      const translations = inject(ContentTranslations);
      // Texts first (so the page is drawn with the store's own words), then the customized ones on top.
      return firstValueFrom(transloco.load(transloco.getActiveLang())).then(() =>
        firstValueFrom(content.load()).then(() => translations.applyLoaded()),
      );
    }),
    provideClientHydration(withEventReplay()),
  ],
};
