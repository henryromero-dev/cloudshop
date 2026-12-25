import { FormBuilder, Validators } from '@angular/forms';
import { DEFAULT_COUNTRY, Profile } from '../../../core/model/profile.model';
import { STORE_COUNTRY, VENEZUELA_DOCUMENT } from '../../../core/model/venezuela.model';

/**
 * Typed form shared by the checkout and the profile page. Its value matches `ShippingDetails`.
 */
export function createCustomerDetailsForm(formBuilder: FormBuilder) {
  return formBuilder.nonNullable.group({
    email: ['', [Validators.required, Validators.email, Validators.maxLength(254)]],
    firstName: ['', [Validators.required, Validators.maxLength(80)]],
    lastName: ['', [Validators.required, Validators.maxLength(80)]],
    phone: ['', [Validators.required, Validators.maxLength(40)]],
    documentId: ['', [Validators.required, Validators.pattern(VENEZUELA_DOCUMENT), Validators.maxLength(20)]],
    address: ['', [Validators.required, Validators.maxLength(200)]],
    city: ['', [Validators.maxLength(80)]],
    state: ['', Validators.required],
    zip: ['', [Validators.maxLength(20)]],
    // The store only ships within Venezuela: the country is not asked, it is always this one.
    country: [DEFAULT_COUNTRY, Validators.required],
  });
}

export type CustomerDetailsForm = ReturnType<typeof createCustomerDetailsForm>;

/**
 * What to put in the form for saved details. Profiles saved before the store was Venezuela-only may carry another
 * country, and the form never shows one: it is always the store's.
 */
export const toDetailsFormValue = (details: Profile): Profile => ({ ...details, country: STORE_COUNTRY });
