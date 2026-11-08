import { describe, expect, it } from 'vitest';
import { STORE_COUNTRY, VENEZUELA_STATES } from './venezuela.model';

describe('Venezuela model', () => {
  it('lists the 24 federal entities, each once', () => {
    expect(VENEZUELA_STATES).toHaveLength(24);
    expect(new Set(VENEZUELA_STATES).size).toBe(24);
    expect(VENEZUELA_STATES).toContain('Distrito Capital');
    expect(VENEZUELA_STATES).toContain('La Guaira');
  });

  it('is alphabetical, so the dropdown is easy to scan', () => {
    const sorted = [...VENEZUELA_STATES].sort((a, b) => a.localeCompare(b, 'es'));
    expect([...VENEZUELA_STATES]).toEqual(sorted);
  });

  it('ships within Venezuela', () => {
    expect(STORE_COUNTRY).toBe('VE');
  });
});
