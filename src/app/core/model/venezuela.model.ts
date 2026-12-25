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

/** Banks by their four-digit code, as Pago Móvil asks for it. Keep it in sync with the API's `common/domain/venezuela.ts`. */
export const VENEZUELA_BANKS = [
  { code: '0102', name: 'Banco de Venezuela' },
  { code: '0104', name: 'Venezolano de Crédito' },
  { code: '0105', name: 'Mercantil' },
  { code: '0108', name: 'Provincial' },
  { code: '0114', name: 'Bancaribe' },
  { code: '0115', name: 'Banco Exterior' },
  { code: '0128', name: 'Banco Caroní' },
  { code: '0134', name: 'Banesco' },
  { code: '0137', name: 'Sofitasa' },
  { code: '0138', name: 'Banco Plaza' },
  { code: '0146', name: 'Bangente' },
  { code: '0151', name: 'BFC Banco Fondo Común' },
  { code: '0156', name: '100% Banco' },
  { code: '0157', name: 'DelSur' },
  { code: '0163', name: 'Banco del Tesoro' },
  { code: '0166', name: 'Banco Agrícola de Venezuela' },
  { code: '0168', name: 'Bancrecer' },
  { code: '0169', name: 'Mi Banco' },
  { code: '0171', name: 'Banco Activo' },
  { code: '0172', name: 'Bancamiga' },
  { code: '0174', name: 'Banplus' },
  { code: '0175', name: 'Banco Bicentenario' },
  { code: '0177', name: 'Banfanb' },
  { code: '0191', name: 'BNC Nacional de Crédito' },
] as const;

export const VENEZUELA_MOBILE_PHONE = /^04\d{9}$/;

export const VENEZUELA_DOCUMENT = /^[VEJGPvejgp]?-?\d{5,10}$/;

export interface MrwAgency {
  id: number;
  code: string;
  name: string;
  address: string;
  state: string;
}

const MRW_ADDRESS_MAX_LENGTH = 200;

export const formatMrwAgencyLabel = (agency: Pick<MrwAgency, 'name' | 'code'>): string =>
  `${agency.name} (${agency.code})`;

export const formatMrwCity = (name: string): string =>
  name
    .toLocaleLowerCase('es')
    .replace(/(^|[\s/-])(\p{L})/gu, (_, sep: string, char: string) => `${sep}${char.toLocaleUpperCase('es')}`)
    .trim();

export const formatMrwAddress = (agency: Pick<MrwAgency, 'name' | 'code' | 'address'>): string =>
  `Agencia MRW ${agency.name} (${agency.code}) - ${agency.address}`.slice(0, MRW_ADDRESS_MAX_LENGTH).trim();
