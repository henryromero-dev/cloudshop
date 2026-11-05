import { ChangeDetectionStrategy, Component, afterNextRender, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { LanguageService } from '../presentation/shared/services/language.service';

@Component({
  selector: 'cs-root',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterOutlet],
  template: '<router-outlet />',
})
export class AppComponent {
  constructor() {
    const language = inject(LanguageService);
    // The server draws the default language; the visitor's saved one is applied right after the page is alive,
    // so what the browser draws first matches what the server sent.
    afterNextRender(() => language.restore());
  }
}
