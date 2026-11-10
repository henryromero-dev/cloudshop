import { ShapeKind } from './magazine.model';

export const SHAPE_PATHS: Partial<Record<ShapeKind, string>> = {
  star: 'M50 0 L61.8 38.2 L100 38.2 L69.1 61.8 L80.9 100 L50 76.4 L19.1 100 L30.9 61.8 L0 38.2 L38.2 38.2 Z',
  heart:
    'M50 95 C10 65 0 40 0 28 C0 12 14 2 28 2 C38 2 46 8 50 16 C54 8 62 2 72 2 C86 2 100 12 100 28 C100 40 90 65 50 95 Z',
};

export const shapePathOf = (kind: ShapeKind): string | null => SHAPE_PATHS[kind] ?? null;
