/** The store sells and ships within Venezuela: its country code (ISO 3166-1 alpha-2). */
export const STORE_COUNTRY = 'VE';

/**
 * The 24 federal entities of Venezuela (23 states and the Capital District), as written in addresses.
 * Keep it in sync with the API's `common/domain/venezuela.ts`, which rejects any other value.
 */
export const VENEZUELA_STATES = [
  'Amazonas',
  'Anzoátegui',
  'Apure',
  'Aragua',
  'Barinas',
  'Bolívar',
  'Carabobo',
  'Cojedes',
  'Delta Amacuro',
  'Distrito Capital',
  'Falcón',
  'Guárico',
  'La Guaira',
  'Lara',
  'Mérida',
  'Miranda',
  'Monagas',
  'Nueva Esparta',
  'Portuguesa',
  'Sucre',
  'Táchira',
  'Trujillo',
  'Yaracuy',
  'Zulia',
] as const;
