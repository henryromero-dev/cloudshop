import { describe, expect, it } from 'vitest';
import { Box, angleAround, boundsOf, normalizeAngle, resizeBox, snapAngle, snapMove } from './magazine-geometry';

const box: Box = { x: 20, y: 20, w: 40, h: 30 };

describe('magazine geometry', () => {
  describe('resizeBox', () => {
    it('grows from the east handle keeping the west side in place', () => {
      const result = resizeBox(box, 0, 'e', 10, 0, 1, false);
      expect(result).toEqual({ x: 20, y: 20, w: 50, h: 30 });
    });

    it('grows from the north-west corner keeping the opposite corner in place', () => {
      const result = resizeBox(box, 0, 'nw', -10, -5, 1, false);
      expect(result.x + result.w).toBeCloseTo(60);
      expect(result.y + result.h).toBeCloseTo(50);
      expect(result.w).toBeCloseTo(50);
      expect(result.h).toBeCloseTo(35);
    });

    it('never gets smaller than the minimum', () => {
      const result = resizeBox(box, 0, 'e', -500, 0, 1, false);
      expect(result.w).toBeGreaterThan(0);
      expect(result.w).toBeCloseTo(1);
    });

    it('keeps the proportions from a corner when asked to', () => {
      const result = resizeBox(box, 0, 'se', 20, 1, 1, true);
      expect(result.w / result.h).toBeCloseTo(box.w / box.h);
    });

    it('follows the element axes when it is rotated', () => {
      const result = resizeBox({ x: 40, y: 40, w: 20, h: 20 }, 90, 'e', 0, 10, 1, false);
      expect(result.w).toBeCloseTo(30);
      expect(result.h).toBeCloseTo(20);
    });

    it('keeps the west side fixed on a rotated element', () => {
      const start: Box = { x: 40, y: 40, w: 20, h: 20 };
      const result = resizeBox(start, 90, 'e', 0, 10, 1, false);
      const westBefore = { x: 50, y: 50 - 10 };
      const westAfter = { x: result.x + result.w / 2, y: result.y + result.h / 2 - result.w / 2 };
      expect(westAfter.x).toBeCloseTo(westBefore.x);
      expect(westAfter.y).toBeCloseTo(westBefore.y);
    });

    it('takes the page ratio into account', () => {
      const result = resizeBox({ x: 0, y: 0, w: 50, h: 50 }, 0, 'e', 10, 0, 0.5, false);
      expect(result.w).toBeCloseTo(60);
    });
  });

  describe('angles', () => {
    it('reads 0 straight above the centre and 90 to the right', () => {
      const square: Box = { x: 40, y: 40, w: 20, h: 20 };
      expect(angleAround(square, 50, 0, 1)).toBeCloseTo(0);
      expect(angleAround(square, 100, 50, 1)).toBeCloseTo(90);
      expect(Math.abs(angleAround(square, 50, 100, 1))).toBeCloseTo(180);
    });

    it('wraps to the range -180 to 180 and snaps to steps', () => {
      expect(normalizeAngle(270)).toBe(-90);
      expect(normalizeAngle(-190)).toBe(170);
      expect(normalizeAngle(360)).toBe(0);
      expect(snapAngle(32)).toBe(30);
      expect(snapAngle(38)).toBe(45);
    });
  });

  describe('snapMove', () => {
    it('lines up with the page centre and edges', () => {
      const result = snapMove({ x: 29.5, y: 10, w: 40, h: 10 }, []);
      expect(result.dx).toBeCloseTo(0.5);
      expect(result.guides.vertical).toEqual([50]);
    });

    it('lines up with another element', () => {
      const result = snapMove({ x: 10, y: 70.4, w: 10, h: 10 }, [{ x: 40, y: 70, w: 10, h: 10 }]);
      expect(result.dy).toBeCloseTo(-0.4);
      expect(result.guides.horizontal).toEqual([70]);
    });

    it('does nothing when nothing is close', () => {
      const result = snapMove({ x: 7, y: 7, w: 10, h: 10 }, []);
      expect(result).toEqual({ dx: 0, dy: 0, guides: { vertical: [], horizontal: [] } });
    });
  });

  it('measures the bounds of several boxes', () => {
    expect(boundsOf([])).toBeNull();
    expect(boundsOf([{ x: 10, y: 10, w: 10, h: 10 }, { x: 30, y: 5, w: 20, h: 10 }])).toEqual({ x: 10, y: 5, w: 40, h: 15 });
  });
});
