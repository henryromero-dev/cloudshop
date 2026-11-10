import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { MagazineEditorStore } from '../../../../application/state/magazine-editor.store';
import { clamp, mapElements } from '../../../../core/model/magazine-layout';
import {
  Box,
  Guides,
  ResizeHandle,
  angleAround,
  boundsOf,
  resizeBox,
  snapAngle,
  snapMove,
} from '../../../../core/model/magazine-geometry';
import { StyleMap, elementStyle } from '../../../../core/model/magazine-render';
import { PageDocument, PageElement } from '../../../../core/model/magazine.model';
import { MagazinePageComponent } from '../../../shared/components/magazine-page/magazine-page.component';
import { RichTextEditorComponent } from '../rich-text-editor/rich-text-editor.component';
import { EditorPreviewService } from '../services/editor-preview.service';
import { TextSessionService } from '../services/text-session.service';

type Point = { x: number; y: number };

interface MoveGesture {
  kind: 'move';
  base: PageDocument;
  start: Point;
  client: Point;
  ids: string[];
  boxes: Map<string, Box>;
  bounds: Box;
  others: Box[];
  started: boolean;
}

interface ResizeGesture {
  kind: 'resize';
  base: PageDocument;
  start: Point;
  id: string;
  box: Box;
  rotation: number;
  handle: ResizeHandle;
  keepAspect: boolean;
}

interface RotateGesture {
  kind: 'rotate';
  base: PageDocument;
  id: string;
  box: Box;
}

interface MarqueeGesture {
  kind: 'marquee';
  start: Point;
  client: Point;
  additive: string[];
}

type Gesture = MoveGesture | ResizeGesture | RotateGesture | MarqueeGesture;

interface HitView {
  element: PageElement;
  style: StyleMap;
  selected: boolean;
}

const PADDING_PX = 48;
const MIN_ZOOM = 0.25;
const MAX_ZOOM = 3;
const DRAG_THRESHOLD_PX = 3;
const NO_GUIDES: Guides = { vertical: [], horizontal: [] };

const boxOf = (element: PageElement): Box => ({ x: element.x, y: element.y, w: element.w, h: element.h });
const round = (value: number, places = 2): number => Math.round(value * 10 ** places) / 10 ** places;

@Component({
  selector: 'cs-editor-stage',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe, MagazinePageComponent, RichTextEditorComponent],
  host: {
    '(window:pointermove)': 'onPointerMove($event)',
    '(window:pointerup)': 'onPointerUp()',
    '(window:pointercancel)': 'onPointerUp()',
  },
  templateUrl: './editor-stage.component.html',
  styleUrl: './editor-stage.component.scss',
})
export class EditorStageComponent {
  protected readonly store = inject(MagazineEditorStore);
  protected readonly session = inject(TextSessionService);
  protected readonly preview = inject(EditorPreviewService);
  private readonly destroyRef = inject(DestroyRef);

  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');
  private readonly pageElement = viewChild.required<ElementRef<HTMLElement>>('page');

  private readonly viewportSize = signal({ width: 0, height: 0 });
  protected readonly zoom = signal(1);
  protected readonly guides = signal<Guides>(NO_GUIDES);
  protected readonly marquee = signal<Box | null>(null);
  protected readonly handles: readonly ResizeHandle[] = ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'];

  private gesture: Gesture | null = null;
  private wasEditing = false;

  protected readonly pageWidth = computed(() => {
    const { width, height } = this.viewportSize();
    const fit = Math.min(width - PADDING_PX, (height - PADDING_PX) * this.store.doc().ratio);
    return Math.max(160, fit * this.zoom());
  });

  protected readonly hits = computed<HitView[]>(() => {
    const selected = new Set(this.store.selection());
    return this.store.doc().elements.map((element, index) => ({
      element,
      style: elementStyle(element, index),
      selected: selected.has(element.id),
    }));
  });

  protected readonly frame = computed(() => {
    const selected = this.store.selectedElements().filter((element) => !element.hidden);
    if (selected.length === 0) {
      return null;
    }
    if (selected.length === 1) {
      const element = selected[0];
      return { ...boxOf(element), rotation: element.rotation, single: true, locked: element.locked };
    }
    const bounds = boundsOf(selected.map(boxOf));
    return bounds ? { ...bounds, rotation: 0, single: false, locked: false } : null;
  });

  protected readonly frameStyle = computed(() => {
    const frame = this.frame();
    return frame
      ? {
          left: `${frame.x}%`,
          top: `${frame.y}%`,
          width: `${frame.w}%`,
          height: `${frame.h}%`,
          transform: `rotate(${frame.rotation}deg)`,
        }
      : null;
  });

  protected readonly showHandles = computed(() => {
    const frame = this.frame();
    return !!frame && frame.single && !frame.locked && this.session.editingId() === null;
  });

  protected readonly zoomLabel = computed(() => `${Math.round(this.zoom() * 100)}%`);
  protected readonly editingIds = computed(() => {
    const id = this.session.editingId();
    return id ? [id] : [];
  });

  constructor() {
    afterNextRender(() => {
      const element = this.viewport().nativeElement;
      const measure = () => this.viewportSize.set({ width: element.clientWidth, height: element.clientHeight });
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
    effect(() => {
      const editing = this.session.editingId() !== null;
      untracked(() => {
        if (editing && !this.wasEditing) {
          this.store.beginGesture();
        } else if (!editing && this.wasEditing) {
          this.store.endGesture();
        }
        this.wasEditing = editing;
      });
    });
  }

  protected zoomIn(): void {
    this.zoom.update((value) => clamp(round(value + 0.25), MIN_ZOOM, MAX_ZOOM));
  }

  protected zoomOut(): void {
    this.zoom.update((value) => clamp(round(value - 0.25), MIN_ZOOM, MAX_ZOOM));
  }

  protected zoomFit(): void {
    this.zoom.set(1);
  }

  protected onBackdropDown(event: PointerEvent): void {
    if (event.button !== 0) {
      return;
    }
    this.session.stop();
    const additive = event.shiftKey ? this.store.selection() : [];
    if (!event.shiftKey) {
      this.store.clearSelection();
    }
    this.gesture = { kind: 'marquee', start: this.toPercent(event), client: { x: event.clientX, y: event.clientY }, additive };
  }

  protected onElementDown(event: PointerEvent, element: PageElement): void {
    if (event.button !== 0 || this.session.editingId() === element.id) {
      return;
    }
    event.stopPropagation();
    if (this.session.editingId() !== null) {
      this.session.stop();
    }
    if (event.shiftKey) {
      this.store.toggleSelection(element.id);
    } else if (!this.store.selection().includes(element.id)) {
      this.store.select([element.id]);
    }
    if (!this.store.selection().includes(element.id)) {
      return;
    }
    const movable = this.store.selectedElements().filter((candidate) => !candidate.locked);
    if (movable.length === 0) {
      return;
    }
    event.preventDefault();
    const ids = movable.map((candidate) => candidate.id);
    const selected = new Set(ids);
    const doc = this.store.doc();
    this.gesture = {
      kind: 'move',
      base: doc,
      start: this.toPercent(event),
      client: { x: event.clientX, y: event.clientY },
      ids,
      boxes: new Map(movable.map((candidate) => [candidate.id, boxOf(candidate)])),
      bounds: boundsOf(movable.map(boxOf)) as Box,
      others: doc.elements.filter((candidate) => !selected.has(candidate.id) && !candidate.hidden).map(boxOf),
      started: false,
    };
  }

  protected onElementDoubleClick(element: PageElement): void {
    if (element.type === 'text' && !element.locked) {
      this.store.select([element.id]);
      this.session.start(element.id);
    }
  }

  protected onHandleDown(event: PointerEvent, handle: ResizeHandle): void {
    const element = this.store.selectedElements()[0];
    if (event.button !== 0 || !element || element.locked) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    this.store.beginGesture();
    this.gesture = {
      kind: 'resize',
      base: this.store.doc(),
      start: this.toPercent(event),
      id: element.id,
      box: boxOf(element),
      rotation: element.rotation,
      handle,
      keepAspect: element.type === 'image',
    };
  }

  protected onRotateDown(event: PointerEvent): void {
    const element = this.store.selectedElements()[0];
    if (event.button !== 0 || !element || element.locked) {
      return;
    }
    event.stopPropagation();
    event.preventDefault();
    this.store.beginGesture();
    this.gesture = { kind: 'rotate', base: this.store.doc(), id: element.id, box: boxOf(element) };
  }

  protected onTextChange(id: string, html: string): void {
    this.store.applyLive(mapElements(this.store.doc(), [id], (element) => ({ ...element, html }) as PageElement));
  }

  protected onPointerMove(event: PointerEvent): void {
    const gesture = this.gesture;
    if (!gesture) {
      return;
    }
    const point = this.toPercent(event);
    switch (gesture.kind) {
      case 'move':
        this.moveBy(gesture, point, event);
        break;
      case 'resize':
        this.resizeTo(gesture, point, event.shiftKey);
        break;
      case 'rotate': {
        const raw = angleAround(gesture.box, point.x, point.y, this.store.doc().ratio);
        const angle = round(event.shiftKey ? snapAngle(raw) : raw, 1);
        this.store.applyLive(mapElements(gesture.base, [gesture.id], (element) => ({ ...element, rotation: angle })));
        break;
      }
      case 'marquee':
        this.sweep(gesture, point, event);
        break;
    }
  }

  protected onPointerUp(): void {
    const gesture = this.gesture;
    this.gesture = null;
    this.guides.set(NO_GUIDES);
    this.marquee.set(null);
    if (gesture?.kind === 'move' && gesture.started) {
      this.store.endGesture();
    } else if (gesture?.kind === 'resize' || gesture?.kind === 'rotate') {
      this.store.endGesture();
    }
  }

  private moveBy(gesture: MoveGesture, point: Point, event: PointerEvent): void {
    if (!gesture.started) {
      if (Math.hypot(event.clientX - gesture.client.x, event.clientY - gesture.client.y) < DRAG_THRESHOLD_PX) {
        return;
      }
      gesture.started = true;
      this.store.beginGesture();
    }
    let dx = point.x - gesture.start.x;
    let dy = point.y - gesture.start.y;
    if (event.altKey) {
      this.guides.set(NO_GUIDES);
    } else {
      const snap = snapMove({ ...gesture.bounds, x: gesture.bounds.x + dx, y: gesture.bounds.y + dy }, gesture.others);
      dx += snap.dx;
      dy += snap.dy;
      this.guides.set(snap.guides);
    }
    this.store.applyLive(
      mapElements(gesture.base, gesture.ids, (element) => {
        const origin = gesture.boxes.get(element.id) as Box;
        return { ...element, x: round(origin.x + dx), y: round(origin.y + dy) };
      }),
    );
  }

  private resizeTo(gesture: ResizeGesture, point: Point, shift: boolean): void {
    const box = resizeBox(
      gesture.box,
      gesture.rotation,
      gesture.handle,
      point.x - gesture.start.x,
      point.y - gesture.start.y,
      this.store.doc().ratio,
      gesture.keepAspect !== shift,
    );
    this.store.applyLive(
      mapElements(gesture.base, [gesture.id], (element) => ({
        ...element,
        x: round(box.x),
        y: round(box.y),
        w: round(box.w),
        h: round(box.h),
      })),
    );
  }

  private sweep(gesture: MarqueeGesture, point: Point, event: PointerEvent): void {
    if (Math.hypot(event.clientX - gesture.client.x, event.clientY - gesture.client.y) < DRAG_THRESHOLD_PX) {
      return;
    }
    const area: Box = {
      x: Math.min(gesture.start.x, point.x),
      y: Math.min(gesture.start.y, point.y),
      w: Math.abs(point.x - gesture.start.x),
      h: Math.abs(point.y - gesture.start.y),
    };
    this.marquee.set(area);
    const inside = this.store
      .doc()
      .elements.filter(
        (element) =>
          !element.hidden &&
          element.x < area.x + area.w &&
          element.x + element.w > area.x &&
          element.y < area.y + area.h &&
          element.y + element.h > area.y,
      )
      .map((element) => element.id);
    this.store.select([...new Set([...gesture.additive, ...inside])]);
  }

  private toPercent(event: PointerEvent): Point {
    const rect = this.pageElement().nativeElement.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 100,
      y: ((event.clientY - rect.top) / rect.height) * 100,
    };
  }
}
