const COUNTRY_CODES = ['US', 'CA', 'MX', 'GB', 'ES', 'FR', 'PT', 'DE', 'IT', 'BR', 'AR', 'CL', 'CO', 'PE'];

export interface CountryOption {
  code: string;
  name: string;
}

/**
 * Country options with names localized to the given language, sorted alphabetically.
 */
export function buildCountryOptions(lang: string): CountryOption[] {
  const names = new Intl.DisplayNames([lang], { type: 'region' });
  return COUNTRY_CODES.map((code) => ({ code, name: names.of(code) ?? code })).sort((a, b) =>
    a.name.localeCompare(b.name, lang),
  );
}
