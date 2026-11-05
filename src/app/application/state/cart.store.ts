import {
  DestroyRef,
  Injectable,
  afterNextRender,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subject, catchError, debounceTime, map, switchMap } from 'rxjs';
import { CartItem } from '../../core/model/checkout';
import { CartLine } from '../../core/model/sales.model';
import { CartStoragePort } from '../../core/ports/cart-storage.port';
import { CartRepository } from '../../core/ports/cart.repository';
import { AuthStore } from './auth.store';

/** Waits for the customer to stop clicking before saving, so a burst of "+" taps is one request. */
const SYNC_DELAY_MS = 400;
/** How many times, and how far apart, a failed load of the account's bag is retried. */
const LOAD_RETRIES = 4;
const LOAD_RETRY_MS = 5000;

/**
 * The shopping bag.
 *
 * - Guests: kept in this browser, so it survives reloads.
 * - Signed-in customers: saved on the server (and so follows them to any device).
 * - Signing in or registering moves the guest bag into the account; signing out empties the screen,
 *   so a bag is never handed over to the next person who uses the device.
 *
 * The saved bag is never overwritten before it has been read: until the account's bag has loaded,
 * changes stay on screen only and are folded in once it arrives.
 */
@Injectable({ providedIn: 'root' })
export class CartStore {
  private readonly auth = inject(AuthStore);
  private readonly repository = inject(CartRepository);
  private readonly guestStorage = inject(CartStoragePort);

  private readonly linesState = signal<CartLine[]>([]);
  /** Bumped on every change: a server answer is only applied as-is if nothing changed while it was on its way. */
  private revision = 0;
  /** `undefined` until the first look at the session; `null` for a guest; otherwise the user id. */
  private owner: string | null | undefined = undefined;
  private started = false;
  /** True once the signed-in account's saved bag has been read; saving is held back until then. */
  private accountLoaded = false;
  /** Identifies the current session so a late answer for a previous one is ignored. */
  private session = 0;
  private readonly pendingSave = new Subject<void>();
  private readonly adjustmentCount = signal(0);

  public readonly lines = this.linesState.asReadonly();
  public readonly count = computed(() =>
    this.linesState().reduce((acc, line) => acc + line.quantity, 0),
  );
  public readonly total = computed(() =>
    this.linesState().reduce((acc, line) => acc + line.unitPrice * line.quantity, 0),
  );
  /** Goes up each time the server removed or trimmed lines that could no longer be bought. */
  public readonly adjustments = this.adjustmentCount.asReadonly();

  constructor() {
    this.pendingSave
      .pipe(
        debounceTime(SYNC_DELAY_MS),
        switchMap(() => this.save()),
        takeUntilDestroyed(inject(DestroyRef)),
      )
      .subscribe(({ lines, revision }) => {
        // A newer change already queued its own save, which will bring the up-to-date answer.
        if (revision === this.revision) {
          this.linesState.set(lines);
        }
      });

    // The bag lives in the browser, so it is read once the page is alive (the server draws it empty, and the first
    // browser render must match). From then on, any change of who is signed in is followed.
    afterNextRender(() => {
      this.started = true;
      this.ownerChanged(this.auth.user()?.id ?? null);
    });
    effect(() => {
      const userId = this.auth.user()?.id ?? null;
      untracked(() => {
        if (this.started) {
          this.ownerChanged(userId);
        }
      });
    });
  }

  public add(line: CartLine): void {
    const lines = this.linesState();
    const existing = lines.find((item) => item.variantId === line.variantId);
    this.commit(
      existing
        ? lines.map((item) =>
            item.variantId === line.variantId
              ? { ...item, quantity: item.quantity + line.quantity }
              : item,
          )
        : [...lines, line],
    );
  }

  public setQuantity(variantId: string, quantity: number): void {
    if (quantity <= 0) {
      this.remove(variantId);
      return;
    }
    this.commit(
      this.linesState().map((item) => (item.variantId === variantId ? { ...item, quantity } : item)),
    );
  }

  public remove(variantId: string): void {
    this.commit(this.linesState().filter((item) => item.variantId !== variantId));
  }

  public clear(): void {
    this.commit([]);
  }

  /**
   * Checks the bag against the catalog: current prices, lines that were retired or sold out disappear and
   * quantities are trimmed to the stock. Bumps `adjustments` when something had to be taken out.
   */
  public refresh(): void {
    const before = this.linesState();
    if (!before.length || (this.owner && !this.accountLoaded)) {
      return;
    }
    const session = this.session;
    const revision = this.revision;
    const items = toItems(before);
    const request = this.owner ? this.repository.get() : this.repository.price(items);

    request.pipe(catchError(() => EMPTY)).subscribe((priced) => {
      if (session !== this.session || revision !== this.revision) {
        return;
      }
      const lost = before.some((line) => {
        const now = priced.find((item) => item.variantId === line.variantId);
        return !now || now.quantity < line.quantity;
      });
      this.linesState.set(priced);
      if (!this.owner) {
        this.guestStorage.write(priced);
      }
      if (lost) {
        this.adjustmentCount.update((value) => value + 1);
      }
    });
  }

  private ownerChanged(userId: string | null): void {
    const previous = this.owner;
    if (previous !== undefined && previous === userId) {
      return;
    }
    this.owner = userId;
    this.session += 1;
    this.accountLoaded = false;

    if (previous === undefined) {
      // First look at the session (page load).
      if (userId) {
        this.loadAccount(() => this.repository.get());
      } else {
        this.linesState.set(this.guestStorage.read());
        this.refresh();
      }
    } else if (previous === null && userId) {
      // A guest signed in or registered: their bag moves into the account. It is only erased from this
      // browser once the server has confirmed it holds it.
      const guestBag = toItems(this.linesState());
      this.loadAccount(
        () => this.repository.merge(guestBag),
        () => this.guestStorage.clear(),
      );
    } else if (!userId) {
      // Signed out: nothing of this bag may reach the next person.
      this.revision += 1;
      this.linesState.set([]);
      this.guestStorage.clear();
    } else {
      // Another account took over without a sign-out in between: start from that account's own bag.
      this.revision += 1;
      this.linesState.set([]);
      this.loadAccount(() => this.repository.get());
    }
  }

  private commit(lines: CartLine[]): void {
    this.linesState.set(lines);
    this.revision += 1;
    if (!this.owner) {
      this.guestStorage.write(lines);
    } else if (this.accountLoaded) {
      this.pendingSave.next();
    }
    // A signed-in change made before the saved bag arrived is folded in when it does (see `showLoaded`).
  }

  /** Reads the account's bag from the server, retrying a few times when the server cannot be reached. */
  private loadAccount(
    request: () => Observable<CartLine[]>,
    onLoaded?: () => void,
    attempt = 0,
    // Taken once, at the first attempt: changes made while retrying must still be recognised as newer.
    revision = this.revision,
  ): void {
    const session = this.session;
    request().subscribe({
      next: (lines) => {
        if (session !== this.session) {
          return;
        }
        this.accountLoaded = true;
        onLoaded?.();
        this.showLoaded(lines, revision);
      },
      error: () => {
        if (session !== this.session || attempt >= LOAD_RETRIES) {
          return;
        }
        setTimeout(() => {
          if (session === this.session) {
            this.loadAccount(request, onLoaded, attempt + 1, revision);
          }
        }, LOAD_RETRY_MS * (attempt + 1));
      },
    });
  }

  private save(): Observable<{ lines: CartLine[]; revision: number }> {
    if (!this.owner || !this.accountLoaded) {
      return EMPTY;
    }
    const revision = this.revision;
    return this.repository.replace(toItems(this.linesState())).pipe(
      map((lines) => ({ lines, revision })),
      catchError(() => EMPTY),
    );
  }

  /**
   * Shows the bag the server sent after a sign-in or a page load. If the customer kept clicking meanwhile,
   * their newer changes are kept: for each item the larger quantity wins and everything is saved again.
   */
  private showLoaded(fromServer: CartLine[], revision: number): void {
    if (revision === this.revision) {
      this.linesState.set(fromServer);
      return;
    }
    const local = this.linesState();
    const merged = fromServer.map((line) => {
      const newer = local.find((item) => item.variantId === line.variantId);
      return newer ? { ...line, quantity: Math.max(line.quantity, newer.quantity) } : line;
    });
    const extras = local.filter((item) => !fromServer.some((line) => line.variantId === item.variantId));
    this.linesState.set([...merged, ...extras]);
    this.revision += 1;
    this.pendingSave.next();
  }
}

const toItems = (lines: CartLine[]): CartItem[] =>
  lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
