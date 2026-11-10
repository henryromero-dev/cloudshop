import { MAGAZINE_MAX_ELEMENTS, PageDocument, PageElement, createElementId } from './magazine.model';

export type AlignEdge = 'left' | 'hcenter' | 'right' | 'top' | 'vcenter' | 'bottom';

export const zIndexOf = (index: number): number => index + 1;

const withElements = (doc: PageDocument, elements: PageElement[]): PageDocument => ({ ...doc, elements });

export function addElement(doc: PageDocument, element: PageElement): PageDocument {
  if (doc.elements.length >= MAGAZINE_MAX_ELEMENTS) {
    return doc;
  }
  return withElements(doc, [...doc.elements, element]);
}

export function mapElements(
  doc: PageDocument,
  ids: readonly string[],
  change: (element: PageElement) => PageElement,
): PageDocument {
  const selected = new Set(ids);
  return withElements(doc, doc.elements.map((element) => (selected.has(element.id) ? change(element) : element)));
}

export function removeElements(doc: PageDocument, ids: readonly string[]): PageDocument {
  const selected = new Set(ids);
  return withElements(doc, doc.elements.filter((element) => !selected.has(element.id)));
}

export function duplicateElements(
  doc: PageDocument,
  ids: readonly string[],
  nextId: () => string = createElementId,
): { doc: PageDocument; ids: string[] } {
  const selected = new Set(ids);
  const room = MAGAZINE_MAX_ELEMENTS - doc.elements.length;
  const copies = doc.elements
    .filter((element) => selected.has(element.id))
    .slice(0, Math.max(0, room))
    .map((element) => ({ ...element, id: nextId(), x: element.x + 2, y: element.y + 2, locked: false }));
  return { doc: withElements(doc, [...doc.elements, ...copies]), ids: copies.map((copy) => copy.id) };
}

export function bringToFront(doc: PageDocument, ids: readonly string[]): PageDocument {
  const selected = new Set(ids);
  const moved = doc.elements.filter((element) => selected.has(element.id));
  const rest = doc.elements.filter((element) => !selected.has(element.id));
  return withElements(doc, [...rest, ...moved]);
}

export function sendToBack(doc: PageDocument, ids: readonly string[]): PageDocument {
  const selected = new Set(ids);
  const moved = doc.elements.filter((element) => selected.has(element.id));
  const rest = doc.elements.filter((element) => !selected.has(element.id));
  return withElements(doc, [...moved, ...rest]);
}

export function bringForward(doc: PageDocument, ids: readonly string[]): PageDocument {
  const selected = new Set(ids);
  const elements = [...doc.elements];
  for (let index = elements.length - 2; index >= 0; index--) {
    if (selected.has(elements[index].id) && !selected.has(elements[index + 1].id)) {
      [elements[index], elements[index + 1]] = [elements[index + 1], elements[index]];
    }
  }
  return withElements(doc, elements);
}

export function sendBackward(doc: PageDocument, ids: readonly string[]): PageDocument {
  const selected = new Set(ids);
  const elements = [...doc.elements];
  for (let index = 1; index < elements.length; index++) {
    if (selected.has(elements[index].id) && !selected.has(elements[index - 1].id)) {
      [elements[index], elements[index - 1]] = [elements[index - 1], elements[index]];
    }
  }
  return withElements(doc, elements);
}

export function moveToIndex(doc: PageDocument, id: string, index: number): PageDocument {
  const from = doc.elements.findIndex((element) => element.id === id);
  if (from < 0) {
    return doc;
  }
  const elements = [...doc.elements];
  const [moved] = elements.splice(from, 1);
  elements.splice(Math.max(0, Math.min(index, elements.length)), 0, moved);
  return withElements(doc, elements);
}

export function alignElements(doc: PageDocument, ids: readonly string[], edge: AlignEdge): PageDocument {
  const selected = doc.elements.filter((element) => ids.includes(element.id));
  if (selected.length === 0) {
    return doc;
  }
  const bounds =
    selected.length === 1
      ? { left: 0, top: 0, right: 100, bottom: 100 }
      : {
          left: Math.min(...selected.map((element) => element.x)),
          top: Math.min(...selected.map((element) => element.y)),
          right: Math.max(...selected.map((element) => element.x + element.w)),
          bottom: Math.max(...selected.map((element) => element.y + element.h)),
        };
  return mapElements(doc, ids, (element) => {
    switch (edge) {
      case 'left':
        return { ...element, x: bounds.left };
      case 'right':
        return { ...element, x: bounds.right - element.w };
      case 'hcenter':
        return { ...element, x: (bounds.left + bounds.right) / 2 - element.w / 2 };
      case 'top':
        return { ...element, y: bounds.top };
      case 'bottom':
        return { ...element, y: bounds.bottom - element.h };
      case 'vcenter':
        return { ...element, y: (bounds.top + bounds.bottom) / 2 - element.h / 2 };
    }
  });
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}
