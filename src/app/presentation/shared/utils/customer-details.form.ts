import { FormBuilder, Validators } from '@angular/forms';
import { DEFAULT_COUNTRY } from '../../../core/model/profile.model';

/**
 * Typed form shared by the checkout and the profile page. Its value matches `ShippingDetails`.
 */
export function createCustomerDetailsForm(formBuilder: FormBuilder) {
  return formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.maxLength(40)]],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: ['', [Validators.required, Validators.maxLength(80)]],
    zip: ['', [Validators.required, Validators.maxLength(20)]],
    country: [DEFAULT_COUNTRY, Validators.required],
  });
}

export type CustomerDetailsForm = ReturnType<typeof createCustomerDetailsForm>;
