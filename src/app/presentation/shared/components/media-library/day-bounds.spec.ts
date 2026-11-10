import { describe, expect, it } from 'vitest';
import { endOfDay, startOfDay } from './day-bounds';

describe('day bounds', () => {
  it('starts the day at local midnight and ends it at the last millisecond', () => {
    expect(startOfDay('2026-11-01')).toBe(new Date(2026, 10, 1, 0, 0, 0, 0).toISOString());
    expect(endOfDay('2026-11-01')).toBe(new Date(2026, 10, 1, 23, 59, 59, 999).toISOString());
  });

  it('gives nothing for an empty day, so the filter is left out', () => {
    expect(startOfDay('')).toBeUndefined();
    expect(endOfDay('')).toBeUndefined();
  });

  it('covers a whole local day between the two bounds', () => {
    const span = new Date(endOfDay('2026-11-01') as string).getTime() - new Date(startOfDay('2026-11-01') as string).getTime();
    expect(span).toBeGreaterThanOrEqual(23 * 60 * 60 * 1000);
    expect(span).toBeLessThan(25 * 60 * 60 * 1000);
  });
});
