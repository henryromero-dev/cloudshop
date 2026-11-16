import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Observable, Subject, of, throwError } from 'rxjs';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Product } from '../../core/model/catalog.model';
import { WishlistRepository } from '../../core/ports/wishlist.repository';
import { AuthStore } from './auth.store';
import { WishlistStore } from './wishlist.store';

const product = (id: string) => ({ id, name: `Product ${id}` }) as Product;
const ids = (products: Product[]) => products.map((item) => item.id);
/** Lets the requests that wait their turn go on. */
const settle = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

describe('WishlistStore', () => {
  let user: ReturnType<typeof signal<{ id: string } | null>>;
  let saved: Product[];
  let list: ReturnType<typeof vi.fn>;
  let add: ReturnType<typeof vi.fn>;
  let remove: ReturnType<typeof vi.fn>;

  const create = () => {
    const store = TestBed.inject(WishlistStore);
    TestBed.tick();
    return store;
  };

  beforeEach(() => {
    user = signal<{ id: string } | null>({ id: 'u-1' });
    saved = [product('p-1'), product('p-2')];
    list = vi.fn(() => of(saved));
    add = vi.fn((id: string) => {
      saved = [product(id), ...saved];
      return of(undefined);
    });
    remove = vi.fn((id: string) => {
      saved = saved.filter((item) => item.id !== id);
      return of(undefined);
    });
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthStore, useValue: { user, isAuthenticated: () => user() !== null } },
        { provide: WishlistRepository, useValue: { list, add, remove } },
      ],
    });
  });

  it('reads the list of the account when the session is there', () => {
    const store = create();

    expect(ids(store.products())).toEqual(['p-1', 'p-2']);
    expect(store.count()).toBe(2);
    expect(store.has('p-1')).toBe(true);
    expect(store.has('p-9')).toBe(false);
    expect(store.loaded()).toBe(true);
    expect(store.failed()).toBe(false);
  });

  it('has nothing for a visitor without an account, and does not ask the server', () => {
    user.set(null);
    const store = create();

    expect(store.count()).toBe(0);
    expect(store.loaded()).toBe(false);
    expect(list).not.toHaveBeenCalled();
    store.toggle('p-1');
    expect(add).not.toHaveBeenCalled();
  });

  it('is empty again, and read for the new account, when the session changes', () => {
    const store = create();

    user.set(null);
    TestBed.tick();
    expect(store.count()).toBe(0);
    expect(store.products()).toEqual([]);

    saved = [product('p-7')];
    user.set({ id: 'u-2' });
    TestBed.tick();
    expect(ids(store.products())).toEqual(['p-7']);
  });

  it('saves a product at once, tells the server, and reads the list again', async () => {
    const store = create();

    store.toggle('p-3');
    expect(store.has('p-3')).toBe(true);
    await settle();

    expect(add).toHaveBeenCalledWith('p-3');
    expect(ids(store.products())).toEqual(['p-3', 'p-1', 'p-2']);
  });

  it('takes a product out at once, from the hearts and from the list', async () => {
    const store = create();

    store.toggle('p-1');
    expect(store.has('p-1')).toBe(false);
    expect(ids(store.products())).toEqual(['p-2']);
    await settle();

    expect(remove).toHaveBeenCalledWith('p-1');
  });

  it('shows the change before the server answers', async () => {
    const answer = new Subject<void>();
    add.mockReturnValue(answer as Observable<void>);
    const store = create();

    store.toggle('p-3');
    await settle();

    expect(store.has('p-3')).toBe(true);
    answer.complete();
  });

  describe('when the server refuses', () => {
    it('takes back a product that could not be saved', async () => {
      add.mockReturnValue(throwError(() => new Error('full')));
      const store = create();

      store.toggle('p-3');
      await settle();

      expect(store.has('p-3')).toBe(false);
      expect(store.count()).toBe(2);
    });

    it('puts back, where it was, a product that could not be removed', async () => {
      remove.mockReturnValue(throwError(() => new Error('down')));
      const store = create();
      list.mockReturnValue(throwError(() => new Error('down')));

      store.toggle('p-1');
      await settle();

      expect(store.has('p-1')).toBe(true);
      expect(ids(store.products())).toEqual(['p-1', 'p-2']);
    });
  });

  describe('when the heart is pressed again before the server answered', () => {
    it('sends the requests about a product one after the other, in the order they were made', async () => {
      const first = new Subject<void>();
      const calls: string[] = [];
      add.mockImplementation(() => {
        calls.push('add');
        return first;
      });
      remove.mockImplementation(() => {
        calls.push('remove');
        return of(undefined);
      });
      const store = create();

      store.toggle('p-3');
      store.toggle('p-3');
      await settle();
      expect(calls).toEqual(['add']);

      first.next();
      first.complete();
      await settle();

      expect(calls).toEqual(['add', 'remove']);
    });

    it('ends as the customer left it, without jumping back when the older request answers', async () => {
      const first = new Subject<void>();
      add.mockReturnValue(first);
      const store = create();
      const reads = list.mock.calls.length;

      store.toggle('p-3');
      store.toggle('p-3');
      first.next();
      first.complete();
      await settle();

      expect(store.has('p-3')).toBe(false);
      expect(list.mock.calls.length).toBe(reads);
    });

    it('does not take back the last change because an older one was refused', async () => {
      const first = new Subject<void>();
      add.mockReturnValueOnce(first);
      const store = create();

      store.toggle('p-3');
      store.toggle('p-3');
      store.toggle('p-3');
      first.error(new Error('refused'));
      await settle();

      expect(store.has('p-3')).toBe(true);
    });
  });

  describe('a reading of the list that was on its way', () => {
    it('does not undo a heart pressed meanwhile', async () => {
      const late = new Subject<Product[]>();
      const store = create();
      list.mockReturnValueOnce(late);

      store.load();
      store.toggle('p-1');
      late.next([product('p-1'), product('p-2')]);
      late.complete();
      await settle();

      expect(store.has('p-1')).toBe(false);
      expect(ids(store.products())).toEqual(['p-2']);
    });

    it('is ignored when the session changed meanwhile', () => {
      const late = new Subject<Product[]>();
      list.mockReturnValueOnce(late);
      const store = create();

      user.set({ id: 'u-2' });
      TestBed.tick();
      late.next([product('stale')]);

      expect(store.has('stale')).toBe(false);
      expect(ids(store.products())).toEqual(['p-1', 'p-2']);
    });
  });

  describe('when the list cannot be read', () => {
    it('says it failed, which is not the same as being empty, and is not loaded', () => {
      list.mockReturnValue(throwError(() => new Error('down')));
      const store = create();

      expect(store.failed()).toBe(true);
      expect(store.loaded()).toBe(false);
      expect(store.count()).toBe(0);
    });

    it('goes back to normal with a new reading that works', () => {
      list.mockReturnValueOnce(throwError(() => new Error('down')));
      const store = create();

      store.load();

      expect(store.failed()).toBe(false);
      expect(store.loaded()).toBe(true);
      expect(ids(store.products())).toEqual(['p-1', 'p-2']);
    });
  });
});
