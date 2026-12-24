import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslocoPipe } from '@jsverse/transloco';
import { VENEZUELA_STATES } from '../../../../core/model/venezuela.model';
import { CustomerDetailsForm } from '../../utils/customer-details.form';

@Component({
  selector: 'cs-customer-details-form',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [ReactiveFormsModule, MatFormFieldModule, MatInputModule, MatSelectModule, TranslocoPipe],
  templateUrl: './customer-details-form.component.html',
  styleUrl: './customer-details-form.component.scss',
})
export class CustomerDetailsFormComponent {
  public readonly group = input.required<CustomerDetailsForm>();

  public readonly shippingHintKey = input<string>();

  public readonly states = VENEZUELA_STATES;
}
