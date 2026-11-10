export const MAGAZINE_DOCUMENT_VERSION = 1;
export const MAGAZINE_MAX_ELEMENTS = 100;
export const DEFAULT_PAGE_RATIO = 0.75;

export const PAGE_RATIOS: readonly { id: string; value: number }[] = [
  { id: 'portrait_3_4', value: 0.75 },
  { id: 'portrait_4_5', value: 0.8 },
  { id: 'square', value: 1 },
  { id: 'landscape_4_3', value: 4 / 3 },
  { id: 'landscape_16_9', value: 16 / 9 },
];

export const MAGAZINE_FONTS: readonly string[] = [
  'Poppins',
  'Open Sans',
  'Georgia',
  'Times New Roman',
  'Arial',
  'Courier New',
  'Impact',
  'Trebuchet MS',
];

export type TextAlign = 'left' | 'center' | 'right' | 'justify';
export type ImageFit = 'cover' | 'contain';
export type ShapeKind = 'rect' | 'ellipse' | 'star' | 'heart';
export const SHAPE_KINDS: readonly ShapeKind[] = ['rect', 'ellipse', 'star', 'heart'];

export const ANIMATION_TYPES = ['none', 'fade', 'slide-up', 'slide-down', 'slide-left', 'slide-right', 'zoom'] as const;
export type AnimationType = (typeof ANIMATION_TYPES)[number];

export interface ElementAnimation {
  type: AnimationType;
  duration: number;
  delay: number;
}

export const DEFAULT_ANIMATION: ElementAnimation = { type: 'none', duration: 600, delay: 0 };

export interface ElementFrame {
  id: string;
  name?: string;
  x: number;
  y: number;
  w: number;
  h: number;
  rotation: number;
  opacity: number;
  locked: boolean;
  hidden: boolean;
  animation?: ElementAnimation;
}

export interface TextElement extends ElementFrame {
  type: 'text';
  html: string;
  fontFamily: string;
  fontSize: number;
  color: string;
  align: TextAlign;
  lineHeight: number;
  letterSpacing: number;
}

export interface ImageElement extends ElementFrame {
  type: 'image';
  url: string;
  alt: string;
  fit: ImageFit;
  radius: number;
}

export interface ShapeElement extends ElementFrame {
  type: 'shape';
  shape: ShapeKind;
  fill: string;
  stroke: string;
  strokeWidth: number;
  radius: number;
}

export type PageElement = TextElement | ImageElement | ShapeElement;
export type ElementType = PageElement['type'];

export interface GradientStop {
  color: string;
  at: number;
}

export interface ColorBackground {
  type: 'color';
  color: string;
}

export interface GradientBackground {
  type: 'gradient';
  angle: number;
  stops: GradientStop[];
}

export interface ImageBackground {
  type: 'image';
  url: string;
  fit: ImageFit;
  x: number;
  y: number;
  color: string;
  opacity: number;
}

export type PageBackground = ColorBackground | GradientBackground | ImageBackground;
export type BackgroundType = PageBackground['type'];

export interface PageDocument {
  version: typeof MAGAZINE_DOCUMENT_VERSION;
  ratio: number;
  background: PageBackground;
  elements: PageElement[];
}

export interface MagazinePageSummary {
  id: string;
  position: number;
  title: string;
  published: boolean;
  createdAt: string;
  updatedAt: string;
  createdBy: string;
  updatedBy: string;
}

export interface MagazinePage extends MagazinePageSummary {
  doc: PageDocument;
}

export interface PublicMagazinePage {
  id: string;
  title: string;
  doc: PageDocument;
}

export interface MagazinePageChanges {
  title?: string;
  published?: boolean;
  doc?: PageDocument;
}

export function emptyDocument(ratio: number = DEFAULT_PAGE_RATIO): PageDocument {
  return {
    version: MAGAZINE_DOCUMENT_VERSION,
    ratio,
    background: { type: 'color', color: '#ffffff' },
    elements: [],
  };
}

export function createElementId(): string {
  return `e${Math.random().toString(36).slice(2, 10)}${Date.now().toString(36)}`;
}

const baseFrame = (x: number, y: number, w: number, h: number): Omit<ElementFrame, 'id'> => ({
  x,
  y,
  w,
  h,
  rotation: 0,
  opacity: 1,
  locked: false,
  hidden: false,
});

export function newTextElement(html = '<p>Texto</p>'): TextElement {
  return {
    ...baseFrame(10, 10, 60, 12),
    id: createElementId(),
    type: 'text',
    html,
    fontFamily: 'Poppins',
    fontSize: 5,
    color: '#111114',
    align: 'left',
    lineHeight: 1.2,
    letterSpacing: 0,
  };
}

export function newShapeElement(shape: ShapeKind = 'rect'): ShapeElement {
  return {
    ...baseFrame(20, 20, 30, 20),
    id: createElementId(),
    type: 'shape',
    shape,
    fill: '#e6177e',
    stroke: '#111114',
    strokeWidth: 0,
    radius: 0,
  };
}

export function newImageElement(url: string, imageRatio: number, pageRatio: number, alt = ''): ImageElement {
  const w = 50;
  const safeImageRatio = imageRatio > 0 ? imageRatio : 1;
  const h = Math.min(100, (w * pageRatio) / safeImageRatio);
  return {
    ...baseFrame(25, Math.max(0, (100 - h) / 2), w, h),
    id: createElementId(),
    type: 'image',
    url,
    alt,
    fit: 'cover',
    radius: 0,
  };
}

export function elementLabel(element: PageElement): string {
  if (element.name) {
    return element.name;
  }
  if (element.type === 'text') {
    const plain = element.html.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
    return plain.slice(0, 28);
  }
  return '';
}
