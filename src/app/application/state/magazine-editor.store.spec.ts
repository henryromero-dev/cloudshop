import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  MagazinePage,
  MagazinePageChanges,
  PublicMagazinePage,
  emptyDocument,
  newShapeElement,
  newTextElement,
} from '../../core/model/magazine.model';
import { MagazineRepository } from '../../core/ports/magazine.repository';
import { MagazineEditorStore } from './magazine-editor.store';

const pageWith = (elements = [newShapeElement(), newShapeElement()]): MagazinePage => ({
  id: 'page-1',
  position: 1,
  title: 'Cover',
  published: false,
  createdAt: '',
  updatedAt: '',
  createdBy: 'admin',
  updatedBy: 'admin',
  doc: { ...emptyDocument(), elements },
});

class FakeRepository extends MagazineRepository {
  public page = pageWith();
  public updates: { id: string; changes: MagazinePageChanges }[] = [];
  public failNext = false;

  public get(): Observable<MagazinePage> {
    return of(this.page);
  }
  public update(id: string, changes: MagazinePageChanges): Observable<MagazinePage> {
    this.updates.push({ id, changes });
    if (this.failNext) {
      this.failNext = false;
      return throwError(() => new Error('offline'));
    }
    return of(this.page);
  }
  public listPublished(): Observable<PublicMagazinePage[]> {
    return of([]);
  }
  public listAll(): Observable<MagazinePage[]> {
    return of([]);
  }
  public create(): Observable<MagazinePage> {
    return of(this.page);
  }
  public delete(): Observable<void> {
    return of(undefined);
  }
}

describe('MagazineEditorStore', () => {
  let repository: FakeRepository;
  let store: MagazineEditorStore;

  const ids = () => store.doc().elements.map((element) => element.id);

  beforeEach(() => {
    vi.useFakeTimers();
    repository = new FakeRepository();
    TestBed.configureTestingModule({
      providers: [MagazineEditorStore, { provide: MagazineRepository, useValue: repository }],
    });
    store = TestBed.inject(MagazineEditorStore);
    store.load('page-1').subscribe();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('loads the page with a clean state', () => {
    expect(store.pageId()).toBe('page-1');
    expect(store.title()).toBe('Cover');
    expect(store.doc().elements).toHaveLength(2);
    expect(store.canUndo()).toBe(false);
    expect(store.status()).toBe('saved');
  });

  describe('history', () => {
    it('undoes and redoes a change', () => {
      const original = ids();
      store.add(newTextElement());
      expect(store.doc().elements).toHaveLength(3);
      expect(store.canUndo()).toBe(true);

      store.undo();
      expect(ids()).toEqual(original);
      expect(store.canRedo()).toBe(true);

      store.redo();
      expect(store.doc().elements).toHaveLength(3);
    });

    it('drops the redo stack when something new is done', () => {
      store.add(newTextElement());
      store.undo();
      store.add(newTextElement());
      expect(store.canRedo()).toBe(false);
    });

    it('records one step for a whole gesture', () => {
      const [first] = store.doc().elements;
      store.beginGesture();
      for (const x of [5, 10, 15, 20]) {
        store.applyLive({ ...store.doc(), elements: store.doc().elements.map((element) => (element.id === first.id ? { ...element, x } : element)) });
      }
      store.endGesture();

      expect(store.doc().elements[0].x).toBe(20);
      store.undo();
      expect(store.doc().elements[0].x).toBe(first.x);
      expect(store.canUndo()).toBe(false);
    });

    it('records nothing for a gesture that changed nothing', () => {
      store.beginGesture();
      store.endGesture();
      expect(store.canUndo()).toBe(false);
    });

    it('forgets the selection of elements that no longer exist after an undo', () => {
      const added = newTextElement();
      store.add(added);
      expect(store.selection()).toEqual([added.id]);
      store.undo();
      expect(store.selection()).toEqual([]);
    });
  });

  describe('stacking', () => {
    it('reorders with the selected elements', () => {
      const [first, second] = store.doc().elements;
      store.select([first.id]);
      store.bringToFront();
      expect(ids()).toEqual([second.id, first.id]);
      store.sendToBack();
      expect(ids()).toEqual([first.id, second.id]);
    });

    it('moves an element to a given level', () => {
      const [first, second] = store.doc().elements;
      store.moveElementToIndex(first.id, 1);
      expect(ids()).toEqual([second.id, first.id]);
    });
  });

  describe('editing', () => {
    it('adds an element and selects it', () => {
      const text = newTextElement();
      store.add(text);
      expect(store.selection()).toEqual([text.id]);
      expect(store.selectedElements()).toHaveLength(1);
    });

    it('does not remove locked elements', () => {
      const [first, second] = store.doc().elements;
      store.select([first.id]);
      store.patchSelected({ locked: true });
      store.select([first.id, second.id]);
      store.removeSelected();
      expect(ids()).toEqual([first.id]);
    });

    it('duplicates the selection and selects the copies', () => {
      const [first] = store.doc().elements;
      store.select([first.id]);
      store.duplicateSelected();
      expect(store.doc().elements).toHaveLength(3);
      expect(store.selection()).toHaveLength(1);
      expect(store.selection()[0]).not.toBe(first.id);
    });

    it('changes the background and the ratio', () => {
      store.setBackground({ type: 'color', color: '#112233' });
      store.setRatio(1);
      expect(store.doc().background).toEqual({ type: 'color', color: '#112233' });
      expect(store.doc().ratio).toBe(1);
    });

    it('toggles the selection of an element', () => {
      const [first] = store.doc().elements;
      store.toggleSelection(first.id);
      expect(store.selection()).toEqual([first.id]);
      store.toggleSelection(first.id);
      expect(store.selection()).toEqual([]);
    });

    it('does not select locked elements with select all', () => {
      const [first, second] = store.doc().elements;
      store.select([first.id]);
      store.patchSelected({ locked: true });
      store.selectAll();
      expect(store.selection()).toEqual([second.id]);
    });
  });

  describe('animation', () => {
    it('starts from the defaults and keeps the other values when one changes', () => {
      const [first] = store.doc().elements;
      store.select([first.id]);
      store.setAnimationOfSelected({ type: 'fade' });
      expect(store.doc().elements[0].animation).toEqual({ type: 'fade', duration: 600, delay: 0 });

      store.setAnimationOfSelected({ delay: 400 });
      expect(store.doc().elements[0].animation).toEqual({ type: 'fade', duration: 600, delay: 400 });
    });

    it('applies to every selected element and can be undone', () => {
      store.selectAll();
      store.setAnimationOfSelected({ type: 'zoom', duration: 900 });
      expect(store.doc().elements.map((element) => element.animation?.type)).toEqual(['zoom', 'zoom']);

      store.undo();
      expect(store.doc().elements.every((element) => element.animation === undefined)).toBe(true);
    });
  });

  describe('saving', () => {
    it('saves on its own once the changes settle', () => {
      store.setTitle('New title');
      TestBed.tick();
      expect(store.status()).toBe('dirty');
      expect(repository.updates).toHaveLength(0);

      vi.advanceTimersByTime(1600);
      expect(repository.updates).toHaveLength(1);
      expect(repository.updates[0].changes).toMatchObject({ title: 'New title', published: false });
      expect(repository.updates[0].changes.doc?.elements).toHaveLength(2);
      expect(store.status()).toBe('saved');
    });

    it('groups a burst of changes into one save', () => {
      store.add(newTextElement());
      TestBed.tick();
      vi.advanceTimersByTime(800);
      store.add(newTextElement());
      TestBed.tick();
      vi.advanceTimersByTime(800);
      expect(repository.updates).toHaveLength(0);
      vi.advanceTimersByTime(1000);
      expect(repository.updates).toHaveLength(1);
      expect(repository.updates[0].changes.doc?.elements).toHaveLength(4);
    });

    it('saves right away on demand', () => {
      store.setPublished(true);
      store.saveNow();
      expect(repository.updates).toHaveLength(1);
      expect(repository.updates[0].changes.published).toBe(true);
    });

    it('reports an error and is dirty again with the next change', () => {
      repository.failNext = true;
      store.setTitle('A');
      store.saveNow();
      expect(store.status()).toBe('error');
      store.setTitle('B');
      expect(store.status()).toBe('dirty');
    });

    it('does nothing when nothing changed', () => {
      TestBed.tick();
      vi.advanceTimersByTime(5000);
      expect(repository.updates).toHaveLength(0);
    });
  });
});
