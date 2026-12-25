import { ShippingDetails } from './sales.model';
import { STORE_COUNTRY } from './venezuela.model';

/**
 * The contact and shipping details a signed-in customer keeps in their profile. They prefill the checkout.
 */
export type Profile = ShippingDetails;

export const DEFAULT_COUNTRY = STORE_COUNTRY;

export const EMPTY_PROFILE: Profile = {
  email: '',
  firstName: '',
  lastName: '',
  phone: '',
  documentId: '',
  address: '',
  city: '',
  state: '',
  zip: '',
  country: DEFAULT_COUNTRY,
};
