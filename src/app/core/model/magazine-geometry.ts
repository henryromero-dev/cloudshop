export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type ResizeHandle = 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw';

export interface Guides {
  vertical: number[];
  horizontal: number[];
}

export interface SnapResult {
  dx: number;
  dy: number;
  guides: Guides;
}

export const MIN_SIZE = 1;
export const SNAP_THRESHOLD = 1.2;

const toRadians = (degrees: number): number => (degrees * Math.PI) / 180;

const rotateVector = (x: number, y: number, degrees: number): { x: number; y: number } => {
  const radians = toRadians(degrees);
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  return { x: x * cos - y * sin, y: x * sin + y * cos };
};

export function normalizeAngle(degrees: number): number {
  const wrapped = ((((degrees + 180) % 360) + 360) % 360) - 180;
  return Object.is(wrapped, -0) ? 0 : wrapped;
}

export function resizeBox(
  box: Box,
  rotation: number,
  handle: ResizeHandle,
  dxPercent: number,
  dyPercent: number,
  ratio: number,
  keepAspect: boolean,
): Box {
  const sx = handle.includes('e') ? 1 : handle.includes('w') ? -1 : 0;
  const sy = handle.includes('s') ? 1 : handle.includes('n') ? -1 : 0;

  const unitW = box.w * ratio;
  const unitH = box.h;
  const local = rotateVector(dxPercent * ratio, dyPercent, -rotation);

  let newW = sx === 0 ? unitW : Math.max(MIN_SIZE * ratio, unitW + sx * local.x);
  let newH = sy === 0 ? unitH : Math.max(MIN_SIZE, unitH + sy * local.y);

  if (keepAspect && sx !== 0 && sy !== 0) {
    const scale = Math.max(newW / unitW, newH / unitH);
    newW = unitW * scale;
    newH = unitH * scale;
  }

  const shift = rotateVector((sx * (newW - unitW)) / 2, (sy * (newH - unitH)) / 2, rotation);
  const centerX = (box.x + box.w / 2) * ratio + shift.x;
  const centerY = box.y + box.h / 2 + shift.y;
  const w = newW / ratio;
  return { x: centerX / ratio - w / 2, y: centerY - newH / 2, w, h: newH };
}

export function angleAround(box: Box, pointerX: number, pointerY: number, ratio: number): number {
  const centerX = (box.x + box.w / 2) * ratio;
  const centerY = box.y + box.h / 2;
  const radians = Math.atan2(pointerY - centerY, pointerX * ratio - centerX);
  return normalizeAngle((radians * 180) / Math.PI + 90);
}

export function snapAngle(degrees: number, step = 15): number {
  return normalizeAngle(Math.round(degrees / step) * step);
}

function closest(values: number[], targets: number[], threshold: number): { delta: number; at: number } | null {
  let best: { delta: number; at: number } | null = null;
  for (const value of values) {
    for (const target of targets) {
      const delta = target - value;
      if (Math.abs(delta) <= threshold && (!best || Math.abs(delta) < Math.abs(best.delta))) {
        best = { delta, at: target };
      }
    }
  }
  return best;
}

export function snapMove(box: Box, others: readonly Box[], threshold: number = SNAP_THRESHOLD): SnapResult {
  const xTargets = [0, 50, 100, ...others.flatMap((other) => [other.x, other.x + other.w / 2, other.x + other.w])];
  const yTargets = [0, 50, 100, ...others.flatMap((other) => [other.y, other.y + other.h / 2, other.y + other.h])];
  const x = closest([box.x, box.x + box.w / 2, box.x + box.w], xTargets, threshold);
  const y = closest([box.y, box.y + box.h / 2, box.y + box.h], yTargets, threshold);
  return {
    dx: x?.delta ?? 0,
    dy: y?.delta ?? 0,
    guides: { vertical: x ? [x.at] : [], horizontal: y ? [y.at] : [] },
  };
}

export function boundsOf(boxes: readonly Box[]): Box | null {
  if (boxes.length === 0) {
    return null;
  }
  const left = Math.min(...boxes.map((box) => box.x));
  const top = Math.min(...boxes.map((box) => box.y));
  const right = Math.max(...boxes.map((box) => box.x + box.w));
  const bottom = Math.max(...boxes.map((box) => box.y + box.h));
  return { x: left, y: top, w: right - left, h: bottom - top };
}
