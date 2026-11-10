import { describe, expect, it } from 'vitest';
import {
  addElement,
  alignElements,
  bringForward,
  bringToFront,
  duplicateElements,
  moveToIndex,
  removeElements,
  sendBackward,
  sendToBack,
  zIndexOf,
} from './magazine-layout';
import { MAGAZINE_MAX_ELEMENTS, PageDocument, emptyDocument, newShapeElement } from './magazine.model';

const shape = (id: string, x = 0, y = 0, w = 10, h = 10) => ({ ...newShapeElement(), id, x, y, w, h });
const docOf = (...ids: string[]): PageDocument => ({ ...emptyDocument(), elements: ids.map((id) => shape(id)) });
const idsOf = (doc: PageDocument) => doc.elements.map((element) => element.id);

describe('magazine layout', () => {
  it('derives the z-index from the place in the list, starting above the background', () => {
    expect(zIndexOf(0)).toBe(1);
    expect(zIndexOf(4)).toBe(5);
  });

  it('adds elements in front and refuses more than the maximum', () => {
    expect(idsOf(addElement(docOf('a'), shape('b')))).toEqual(['a', 'b']);
    const full: PageDocument = {
      ...emptyDocument(),
      elements: Array.from({ length: MAGAZINE_MAX_ELEMENTS }, (_, i) => shape(`e${i}`)),
    };
    expect(addElement(full, shape('extra'))).toBe(full);
  });

  it('brings elements to the front and sends them to the back keeping their relative order', () => {
    const doc = docOf('a', 'b', 'c', 'd');
    expect(idsOf(bringToFront(doc, ['b', 'a']))).toEqual(['c', 'd', 'a', 'b']);
    expect(idsOf(sendToBack(doc, ['c', 'd']))).toEqual(['c', 'd', 'a', 'b']);
  });

  it('moves one level at a time and stops at the ends', () => {
    const doc = docOf('a', 'b', 'c');
    expect(idsOf(bringForward(doc, ['a']))).toEqual(['b', 'a', 'c']);
    expect(idsOf(bringForward(doc, ['c']))).toEqual(['a', 'b', 'c']);
    expect(idsOf(sendBackward(doc, ['c']))).toEqual(['a', 'c', 'b']);
    expect(idsOf(sendBackward(doc, ['a']))).toEqual(['a', 'b', 'c']);
  });

  it('moves a selection of several elements as a block', () => {
    const doc = docOf('a', 'b', 'c', 'd');
    expect(idsOf(bringForward(doc, ['a', 'b']))).toEqual(['c', 'a', 'b', 'd']);
    expect(idsOf(sendBackward(doc, ['c', 'd']))).toEqual(['a', 'c', 'd', 'b']);
  });

  it('moves an element to a given level', () => {
    const doc = docOf('a', 'b', 'c');
    expect(idsOf(moveToIndex(doc, 'a', 2))).toEqual(['b', 'c', 'a']);
    expect(idsOf(moveToIndex(doc, 'c', 0))).toEqual(['c', 'a', 'b']);
    expect(idsOf(moveToIndex(doc, 'c', 99))).toEqual(['a', 'b', 'c']);
    expect(moveToIndex(doc, 'missing', 0)).toBe(doc);
  });

  it('removes elements', () => {
    expect(idsOf(removeElements(docOf('a', 'b', 'c'), ['a', 'c']))).toEqual(['b']);
  });

  it('duplicates in front, shifted, unlocked and with new ids', () => {
    const doc: PageDocument = { ...emptyDocument(), elements: [{ ...shape('a', 10, 10), locked: true }, shape('b')] };
    let counter = 0;
    const result = duplicateElements(doc, ['a'], () => `copy${++counter}`);
    expect(idsOf(result.doc)).toEqual(['a', 'b', 'copy1']);
    expect(result.ids).toEqual(['copy1']);
    expect(result.doc.elements[2]).toMatchObject({ x: 12, y: 12, locked: false });
  });

  describe('align', () => {
    it('aligns a single element to the page', () => {
      const doc: PageDocument = { ...emptyDocument(), elements: [shape('a', 30, 30, 20, 10)] };
      expect(alignElements(doc, ['a'], 'left').elements[0]).toMatchObject({ x: 0 });
      expect(alignElements(doc, ['a'], 'right').elements[0]).toMatchObject({ x: 80 });
      expect(alignElements(doc, ['a'], 'hcenter').elements[0]).toMatchObject({ x: 40 });
      expect(alignElements(doc, ['a'], 'bottom').elements[0]).toMatchObject({ y: 90 });
      expect(alignElements(doc, ['a'], 'vcenter').elements[0]).toMatchObject({ y: 45 });
    });

    it('aligns several elements to the bounds of the selection', () => {
      const doc: PageDocument = { ...emptyDocument(), elements: [shape('a', 10, 10, 10, 10), shape('b', 50, 40, 20, 10)] };
      const left = alignElements(doc, ['a', 'b'], 'left');
      expect(left.elements.map((element) => element.x)).toEqual([10, 10]);
      const right = alignElements(doc, ['a', 'b'], 'right');
      expect(right.elements.map((element) => element.x)).toEqual([60, 50]);
    });
  });
});
