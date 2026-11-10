import { zIndexOf } from './magazine-layout';
import { shapePathOf } from './magazine-shapes';
import { PageBackground, PageElement } from './magazine.model';

export type StyleMap = Record<string, string | number>;

export interface BackgroundLayers {
  base: StyleMap;
  image: StyleMap | null;
}

const cssUrl = (url: string): string => `url("${url.replace(/["\\()\s]/g, encodeURIComponent)}")`;
const quote = (family: string): string => `'${family.replace(/'/g, '')}'`;

export interface Motion {
  className: string;
  style: StyleMap;
}

export function motionOf(element: PageElement): Motion | null {
  const animation = element.animation;
  if (!animation || animation.type === 'none') {
    return null;
  }
  return {
    className: `magazine-page__motion--${animation.type}`,
    style: { '--magazine-duration': `${animation.duration}ms`, '--magazine-delay': `${animation.delay}ms` },
  };
}

export function animationLength(elements: readonly PageElement[]): number {
  return elements.reduce(
    (longest, element) =>
      element.animation && element.animation.type !== 'none'
        ? Math.max(longest, element.animation.delay + element.animation.duration)
        : longest,
    0,
  );
}

export function backgroundLayers(background: PageBackground): BackgroundLayers {
  switch (background.type) {
    case 'color':
      return { base: { 'background-color': background.color }, image: null };
    case 'gradient': {
      const stops = [...background.stops].sort((a, b) => a.at - b.at).map((stop) => `${stop.color} ${stop.at}%`);
      return { base: { 'background-image': `linear-gradient(${background.angle}deg, ${stops.join(', ')})` }, image: null };
    }
    case 'image':
      return {
        base: { 'background-color': background.color },
        image: {
          'background-image': cssUrl(background.url),
          'background-size': background.fit,
          'background-position': `${background.x}% ${background.y}%`,
          'background-repeat': 'no-repeat',
          opacity: background.opacity,
        },
      };
  }
}

export function elementStyle(element: PageElement, index: number): StyleMap {
  const style: StyleMap = {
    left: `${element.x}%`,
    top: `${element.y}%`,
    width: `${element.w}%`,
    height: `${element.h}%`,
    transform: element.rotation === 0 ? 'none' : `rotate(${element.rotation}deg)`,
    opacity: element.opacity,
    'z-index': zIndexOf(index),
  };
  if (element.hidden) {
    style['display'] = 'none';
  }
  switch (element.type) {
    case 'text':
      return {
        ...style,
        'font-family': `${quote(element.fontFamily)}, sans-serif`,
        'font-size': `${element.fontSize}cqw`,
        color: element.color,
        'text-align': element.align,
        'line-height': element.lineHeight,
        'letter-spacing': `${element.letterSpacing}em`,
      };
    case 'image':
      return { ...style, 'border-radius': `${element.radius}%` };
    case 'shape':
      if (shapePathOf(element.shape)) {
        return { ...style, 'background-color': 'transparent', 'border-radius': '0', border: 'none' };
      }
      return {
        ...style,
        'background-color': element.fill,
        'border-radius': element.shape === 'ellipse' ? '50%' : `${element.radius}%`,
        border: element.strokeWidth > 0 ? `${element.strokeWidth / 10}cqw solid ${element.stroke}` : 'none',
      };
  }
}
