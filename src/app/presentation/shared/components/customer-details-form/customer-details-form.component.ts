import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '../../services/language.service';
import { buildCountryOptions } from '../../utils/countries';
import { CustomerDetailsForm } from '../../utils/customer-details.form';

@Component({
  selector: 'cs-customer-details-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, TranslocoPipe],
  templateUrl: './customer-details-form.component.html',
})
export class CustomerDetailsFormComponent {
  public readonly group = input.required<CustomerDetailsForm>();

  private readonly lang = inject(LanguageService).active;
  public readonly countries = computed(() => buildCountryOptions(this.lang()));
}
