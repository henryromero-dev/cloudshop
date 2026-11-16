import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { catchError, firstValueFrom, of } from 'rxjs';
import { Product } from '../../core/model/catalog.model';
import { WishlistRepository } from '../../core/ports/wishlist.repository';
import { AuthStore } from './auth.store';

/**
 * The products the signed-in customer saved. It only exists for an account: a guest has no list, so the hearts stay
 * empty and pressing one leads to the login. The list is read when the session opens and cleared when it closes, so it
 * is never handed over to the next person who uses the device.
 *
 * A heart answers at once (the change is shown before the server confirms it). What the customer did last always wins:
 * the requests about one product go to the server one after the other, in the order they were made, and an answer
 * about something older (or a reading of the list that started before the last change) is ignored instead of undoing it.
 * A change the server refuses is taken back.
 */
@Injectable({ providedIn: 'root' })
export class WishlistStore {
  private readonly auth = inject(AuthStore);
  private readonly repository = inject(WishlistRepository);

  private readonly productsState = signal<Product[]>([]);
  private readonly idsState = signal<ReadonlySet<string>>(new Set());
  private readonly loadedState = signal(false);
  private readonly failedState = signal(false);
  /** Identifies the current session, so a late answer for a previous one is ignored. */
  private session = 0;
  /** Goes up with every change of a heart: a reading of the list that started before it is out of date. */
  private revision = 0;
  /** The last thing asked for each product, to tell the answer of the final request from the ones before it. */
  private readonly lastIntent = new Map<string, number>();
  private intents = 0;
  /** The requests about a product, one after the other. */
  private readonly queues = new Map<string, Promise<void>>();

  /** The saved products that can still be bought, most recent first. */
  public readonly products = this.productsState.asReadonly();
  public readonly count = computed(() => this.idsState().size);
  /** True once the list of the account was read (an empty list is loaded too). */
  public readonly loaded = this.loadedState.asReadonly();
  /** The list could not be read, which is different from it being empty. */
  public readonly failed = this.failedState.asReadonly();

  constructor() {
    effect(() => {
      const userId = this.auth.user()?.id ?? null;
      untracked(() => this.open(userId));
    });
  }

  public has(productId: string): boolean {
    return this.idsState().has(productId);
  }

  /** Saves the product, or takes it out when it was saved. Does nothing without a session. */
  public toggle(productId: string): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    const adding = !this.has(productId);
    const session = this.session;
    const intent = ++this.intents;
    this.lastIntent.set(productId, intent);
    this.revision++;

    const position = this.productsState().findIndex((product) => product.id === productId);
    const removed = adding ? undefined : this.productsState()[position];
    this.setSaved(productId, adding);
    if (!adding) {
      this.productsState.update((products) => products.filter((product) => product.id !== productId));
    }

    const previous = this.queues.get(productId) ?? Promise.resolve();
    const run = previous.then(async () => {
      if (session !== this.session) {
        return;
      }
      let refused = false;
      try {
        await firstValueFrom(adding ? this.repository.add(productId) : this.repository.remove(productId));
      } catch {
        refused = true;
      }
      const isLast = this.lastIntent.get(productId) === intent;
      if (session !== this.session || !isLast) {
        return;
      }
      if (refused) {
        this.setSaved(productId, !adding);
        if (removed) {
          this.productsState.update((products) => [...products.slice(0, position), removed, ...products.slice(position)]);
        }
        this.load();
      } else if (adding) {
        this.load();
      }
    });
    this.queues.set(productId, run);
    void run.finally(() => {
      if (this.queues.get(productId) === run) {
        this.queues.delete(productId);
        this.lastIntent.delete(productId);
      }
    });
  }

  /** Reads the list again, e.g. when its page opens. */
  public load(): void {
    if (!this.auth.isAuthenticated()) {
      return;
    }
    const session = this.session;
    const revision = this.revision;
    this.failedState.set(false);
    this.repository
      .list()
      .pipe(catchError(() => of(null)))
      .subscribe((products) => {
        if (session !== this.session) {
          return;
        }
        if (!products) {
          this.failedState.set(true);
          return;
        }
        if (revision !== this.revision) {
          if (!this.loadedState()) {
            this.load();
          }
          return;
        }
        this.productsState.set(products);
        this.idsState.set(new Set(products.map((product) => product.id)));
        this.loadedState.set(true);
      });
  }

  private open(userId: string | null): void {
    this.session++;
    this.revision++;
    this.lastIntent.clear();
    this.queues.clear();
    this.productsState.set([]);
    this.idsState.set(new Set());
    this.loadedState.set(false);
    this.failedState.set(false);
    if (userId) {
      this.load();
    }
  }

  private setSaved(productId: string, saved: boolean): void {
    this.idsState.update((ids) => {
      const next = new Set(ids);
      if (saved) {
        next.add(productId);
      } else {
        next.delete(productId);
      }
      return next;
    });
  }
}
