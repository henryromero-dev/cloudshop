import { describe, expect, it } from 'vitest';
import { animationLength, backgroundLayers, elementStyle, motionOf } from './magazine-render';
import { newImageElement, newShapeElement, newTextElement } from './magazine.model';

describe('magazine render', () => {
  it('stacks elements by their place in the list', () => {
    const text = newTextElement();
    expect(elementStyle(text, 0)['z-index']).toBe(1);
    expect(elementStyle(text, 6)['z-index']).toBe(7);
  });

  it('positions and sizes elements in percentages and rotates them', () => {
    const style = elementStyle({ ...newShapeElement(), x: 5, y: 6, w: 7, h: 8, rotation: 30 }, 0);
    expect(style).toMatchObject({ left: '5%', top: '6%', width: '7%', height: '8%', transform: 'rotate(30deg)' });
    expect(elementStyle({ ...newShapeElement(), rotation: 0 }, 0)['transform']).toBe('none');
  });

  it('hides hidden elements', () => {
    expect(elementStyle({ ...newShapeElement(), hidden: true }, 0)['display']).toBe('none');
    expect(elementStyle(newShapeElement(), 0)['display']).toBeUndefined();
  });

  it('sizes text relative to the page width', () => {
    const style = elementStyle({ ...newTextElement(), fontSize: 4.5, fontFamily: "Pop'pins" }, 0);
    expect(style['font-size']).toBe('4.5cqw');
    expect(style['font-family']).toBe("'Poppins', sans-serif");
  });

  it('draws ellipses with a circular radius and strokes relative to the page', () => {
    const style = elementStyle({ ...newShapeElement('ellipse'), strokeWidth: 20, stroke: '#000000' }, 0);
    expect(style['border-radius']).toBe('50%');
    expect(style['border']).toBe('2cqw solid #000000');
    expect(elementStyle({ ...newShapeElement(), strokeWidth: 0 }, 0)['border']).toBe('none');
  });

  it('draws star and heart as transparent boxes, because the shape itself is a path', () => {
    for (const kind of ['star', 'heart'] as const) {
      const style = elementStyle({ ...newShapeElement(kind), fill: '#ff0000', strokeWidth: 10 }, 0);
      expect(style['background-color']).toBe('transparent');
      expect(style['border']).toBe('none');
      expect(style['border-radius']).toBe('0');
    }
  });

  it('keeps the proportions of a new image on a page that is not square', () => {
    const wide = newImageElement('/api/media/images/2026/11/a.webp', 2, 0.75);
    const pagePxWidth = 0.75 * 100;
    expect((wide.w * pagePxWidth) / (wide.h * 100)).toBeCloseTo(2);
  });

  describe('motion', () => {
    const animated = (type: 'fade' | 'slide-up' | 'none', duration = 600, delay = 0) => ({
      ...newShapeElement(),
      animation: { type, duration, delay },
    });

    it('has none for elements without an animation or with the animation off', () => {
      expect(motionOf(newShapeElement())).toBeNull();
      expect(motionOf(animated('none'))).toBeNull();
    });

    it('names the effect and carries its times', () => {
      expect(motionOf(animated('slide-up', 800, 250))).toEqual({
        className: 'magazine-page__motion--slide-up',
        style: { '--magazine-duration': '800ms', '--magazine-delay': '250ms' },
      });
    });

    it('measures how long the whole page takes to play, counting delays', () => {
      expect(animationLength([newShapeElement(), animated('none', 3000)])).toBe(0);
      expect(animationLength([animated('fade', 600, 0), animated('slide-up', 500, 1000)])).toBe(1500);
    });
  });

  describe('background', () => {
    it('draws a flat colour', () => {
      expect(backgroundLayers({ type: 'color', color: '#112233' })).toEqual({
        base: { 'background-color': '#112233' },
        image: null,
      });
    });

    it('draws a gradient with its stops in order', () => {
      const { base } = backgroundLayers({
        type: 'gradient',
        angle: 45,
        stops: [{ color: '#ffffff', at: 100 }, { color: '#000000', at: 0 }],
      });
      expect(base['background-image']).toBe('linear-gradient(45deg, #000000 0%, #ffffff 100%)');
    });

    it('draws a picture over a colour, with its own opacity', () => {
      const layers = backgroundLayers({
        type: 'image',
        url: '/api/media/images/2026/11/a b.webp',
        fit: 'cover',
        x: 30,
        y: 70,
        color: '#000000',
        opacity: 0.5,
      });
      expect(layers.base).toEqual({ 'background-color': '#000000' });
      expect(layers.image).toMatchObject({ 'background-size': 'cover', 'background-position': '30% 70%', opacity: 0.5 });
      expect(layers.image?.['background-image']).toBe('url("/api/media/images/2026/11/a%20b.webp")');
    });
  });
});
