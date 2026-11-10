import { DestroyRef, Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { Observable, tap } from 'rxjs';
import {
  AlignEdge,
  addElement,
  alignElements,
  bringForward,
  bringToFront,
  duplicateElements,
  mapElements,
  moveToIndex,
  removeElements,
  sendBackward,
  sendToBack,
} from '../../core/model/magazine-layout';
import {
  DEFAULT_ANIMATION,
  ElementAnimation,
  PageBackground,
  PageDocument,
  PageElement,
  emptyDocument,
} from '../../core/model/magazine.model';
import { MagazineRepository } from '../../core/ports/magazine.repository';

const HISTORY_LIMIT = 100;
const AUTOSAVE_DELAY_MS = 1500;

export type SaveStatus = 'saved' | 'dirty' | 'saving' | 'error';

@Injectable()
export class MagazineEditorStore {
  private readonly repository = inject(MagazineRepository);
  private readonly destroyRef = inject(DestroyRef);

  private readonly pageIdState = signal<string | null>(null);
  private readonly titleState = signal('');
  private readonly publishedState = signal(false);
  private readonly docState = signal<PageDocument>(emptyDocument());
  private readonly selectionState = signal<string[]>([]);
  private readonly past = signal<PageDocument[]>([]);
  private readonly future = signal<PageDocument[]>([]);
  private readonly revision = signal(0);
  private readonly savedRevision = signal(0);
  private readonly saving = signal(false);
  private readonly failed = signal(false);

  private gestureBase: PageDocument | null = null;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private queued = false;

  public readonly pageId = this.pageIdState.asReadonly();
  public readonly title = this.titleState.asReadonly();
  public readonly published = this.publishedState.asReadonly();
  public readonly doc = this.docState.asReadonly();
  public readonly selection = this.selectionState.asReadonly();

  public readonly selectedElements = computed(() => {
    const selected = new Set(this.selectionState());
    return this.docState().elements.filter((element) => selected.has(element.id));
  });
  public readonly canUndo = computed(() => this.past().length > 0);
  public readonly canRedo = computed(() => this.future().length > 0);
  public readonly isDirty = computed(() => this.revision() !== this.savedRevision());
  public readonly status = computed<SaveStatus>(() => {
    if (this.saving()) {
      return 'saving';
    }
    if (this.failed()) {
      return 'error';
    }
    return this.isDirty() ? 'dirty' : 'saved';
  });

  constructor() {
    effect(() => {
      this.revision();
      untracked(() => this.scheduleSave());
    });
    this.destroyRef.onDestroy(() => {
      this.clearTimer();
      if (this.isDirty() && this.pageIdState()) {
        this.saveNow();
      }
    });
  }

  public load(id: string): Observable<unknown> {
    return this.repository.get(id).pipe(
      tap((page) => {
        this.pageIdState.set(page.id);
        this.titleState.set(page.title);
        this.publishedState.set(page.published);
        this.docState.set(page.doc);
        this.selectionState.set([]);
        this.past.set([]);
        this.future.set([]);
        this.revision.set(0);
        this.savedRevision.set(0);
        this.failed.set(false);
      }),
    );
  }

  public setTitle(title: string): void {
    this.titleState.set(title);
    this.touch();
  }

  public setPublished(published: boolean): void {
    this.publishedState.set(published);
    this.touch();
  }

  public select(ids: string[]): void {
    this.selectionState.set(ids);
  }

  public toggleSelection(id: string): void {
    this.selectionState.update((ids) => (ids.includes(id) ? ids.filter((value) => value !== id) : [...ids, id]));
  }

  public selectAll(): void {
    this.selectionState.set(this.docState().elements.filter((element) => !element.locked).map((element) => element.id));
  }

  public clearSelection(): void {
    this.selectionState.set([]);
  }

  public commit(next: PageDocument): void {
    if (next === this.docState()) {
      return;
    }
    this.pushHistory(this.docState());
    this.docState.set(next);
    this.touch();
  }

  public beginGesture(): void {
    this.gestureBase = this.docState();
  }

  public applyLive(next: PageDocument): void {
    this.docState.set(next);
    this.touch();
  }

  public endGesture(): void {
    const base = this.gestureBase;
    this.gestureBase = null;
    if (base && base !== this.docState()) {
      this.pushHistory(base);
    }
  }

  public undo(): void {
    const previous = this.past().at(-1);
    if (!previous) {
      return;
    }
    this.past.update((stack) => stack.slice(0, -1));
    this.future.update((stack) => [...stack, this.docState()]);
    this.restore(previous);
  }

  public redo(): void {
    const next = this.future().at(-1);
    if (!next) {
      return;
    }
    this.future.update((stack) => stack.slice(0, -1));
    this.past.update((stack) => [...stack, this.docState()]);
    this.restore(next);
  }

  public add(element: PageElement): void {
    this.commit(addElement(this.docState(), element));
    if (this.docState().elements.some((candidate) => candidate.id === element.id)) {
      this.selectionState.set([element.id]);
    }
  }

  public updateSelected(change: (element: PageElement) => PageElement): void {
    this.commit(mapElements(this.docState(), this.selectionState(), change));
  }

  public patchSelected(patch: Record<string, string | number | boolean>): void {
    this.updateSelected((element) => ({ ...element, ...patch }) as PageElement);
  }

  public patchElement(id: string, patch: Record<string, string | number | boolean>): void {
    this.commit(mapElements(this.docState(), [id], (element) => ({ ...element, ...patch }) as PageElement));
  }

  public setAnimationOfSelected(patch: Partial<ElementAnimation>): void {
    this.updateSelected((element) => ({ ...element, animation: { ...(element.animation ?? DEFAULT_ANIMATION), ...patch } }));
  }

  public removeSelected(): void {
    const ids = this.selectionState().filter((id) => !this.isLocked(id));
    if (ids.length === 0) {
      return;
    }
    this.commit(removeElements(this.docState(), ids));
    this.selectionState.set([]);
  }

  public duplicateSelected(): void {
    const result = duplicateElements(this.docState(), this.selectionState());
    this.commit(result.doc);
    if (result.ids.length > 0) {
      this.selectionState.set(result.ids);
    }
  }

  public bringToFront(): void {
    this.commit(bringToFront(this.docState(), this.selectionState()));
  }

  public sendToBack(): void {
    this.commit(sendToBack(this.docState(), this.selectionState()));
  }

  public bringForward(): void {
    this.commit(bringForward(this.docState(), this.selectionState()));
  }

  public sendBackward(): void {
    this.commit(sendBackward(this.docState(), this.selectionState()));
  }

  public moveElementToIndex(id: string, index: number): void {
    this.commit(moveToIndex(this.docState(), id, index));
  }

  public align(edge: AlignEdge): void {
    this.commit(alignElements(this.docState(), this.selectionState(), edge));
  }

  public setBackground(background: PageBackground): void {
    this.commit({ ...this.docState(), background });
  }

  public setRatio(ratio: number): void {
    this.commit({ ...this.docState(), ratio });
  }

  public saveNow(): void {
    const id = this.pageIdState();
    if (!id) {
      return;
    }
    this.clearTimer();
    if (this.saving()) {
      this.queued = true;
      return;
    }
    const revision = this.revision();
    this.saving.set(true);
    this.failed.set(false);
    this.repository
      .update(id, { title: this.titleState(), published: this.publishedState(), doc: this.docState() })
      .subscribe({
        next: () => {
          this.saving.set(false);
          this.savedRevision.set(revision);
          if (this.queued || this.isDirty()) {
            this.queued = false;
            this.scheduleSave();
          }
        },
        error: () => {
          this.saving.set(false);
          this.failed.set(true);
        },
      });
  }

  private isLocked(id: string): boolean {
    return this.docState().elements.some((element) => element.id === id && element.locked);
  }

  private restore(doc: PageDocument): void {
    this.docState.set(doc);
    const existing = new Set(doc.elements.map((element) => element.id));
    this.selectionState.update((ids) => ids.filter((id) => existing.has(id)));
    this.touch();
  }

  private pushHistory(doc: PageDocument): void {
    this.past.update((stack) => [...stack, doc].slice(-HISTORY_LIMIT));
    this.future.set([]);
  }

  private touch(): void {
    this.revision.update((value) => value + 1);
    this.failed.set(false);
  }

  private scheduleSave(): void {
    if (!this.isDirty() || !this.pageIdState()) {
      return;
    }
    this.clearTimer();
    this.timer = setTimeout(() => this.saveNow(), AUTOSAVE_DELAY_MS);
  }

  private clearTimer(): void {
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
  }
}
