import { describe, expect, it } from 'vitest';
import { pageIndexFrom, renderWindow } from './magazine-reader';

describe('magazine reader', () => {
  describe('renderWindow', () => {
    it('draws the current page and its neighbours', () => {
      expect(renderWindow(3, 10)).toEqual({ from: 2, to: 4 });
    });

    it('stays inside the magazine at both ends', () => {
      expect(renderWindow(0, 10)).toEqual({ from: 0, to: 1 });
      expect(renderWindow(9, 10)).toEqual({ from: 8, to: 9 });
      expect(renderWindow(0, 1)).toEqual({ from: 0, to: 0 });
    });
  });

  describe('pageIndexFrom', () => {
    it('reads the page of the url as a zero-based index', () => {
      expect(pageIndexFrom('3', 10)).toBe(2);
      expect(pageIndexFrom('1', 10)).toBe(0);
    });

    it('falls back to the first page for anything that is not a page', () => {
      expect(pageIndexFrom(undefined, 10)).toBe(0);
      expect(pageIndexFrom('abc', 10)).toBe(0);
      expect(pageIndexFrom('0', 10)).toBe(0);
      expect(pageIndexFrom('-4', 10)).toBe(0);
    });

    it('keeps a page past the end inside the magazine', () => {
      expect(pageIndexFrom('99', 10)).toBe(9);
      expect(pageIndexFrom('99', 0)).toBe(0);
    });
  });
});
