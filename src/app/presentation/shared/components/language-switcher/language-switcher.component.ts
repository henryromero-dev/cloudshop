import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../services/language.service';

@Component({
  selector: 'cs-language-switcher',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatSelectModule, TranslocoPipe],
  templateUrl: './language-switcher.component.html',
  styleUrl: './language-switcher.component.scss',
})
export class LanguageSwitcherComponent {
  private readonly language = inject(LanguageService);

  public readonly languages = this.language.languages;
  public readonly active = this.language.active;

  public select(lang: string): void {
    this.language.set(lang);
  }
}
