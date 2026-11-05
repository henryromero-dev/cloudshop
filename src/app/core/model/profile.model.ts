import { ShippingDetails } from './sales.model';

/**
 * The contact and shipping details a signed-in customer keeps in their profile. They prefill the checkout.
 */
export type Profile = ShippingDetails;

export const DEFAULT_COUNTRY = 'US';

export const EMPTY_PROFILE: Profile = {
  email: '',
  firstName: '',
  lastName: '',
  phone: '',
  address: '',
  city: '',
  zip: '',
  country: DEFAULT_COUNTRY,
};
