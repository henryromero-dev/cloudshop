import { TestBed } from '@angular/core/testing';
import { Observable, firstValueFrom, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthConfig,
  TextCaptchaChallenge, Credentials, RegisterCommand, Session, UserRole } from '../../core/model/auth.model';
import { CartItem } from '../../core/model/checkout';
import { CartLine } from '../../core/model/sales.model';
import { AuthRepository } from '../../core/ports/auth.repository';
import { CartStoragePort } from '../../core/ports/cart-storage.port';
import { CartRepository } from '../../core/ports/cart.repository';
import { SessionStoragePort } from '../../core/ports/token-storage.port';
import { AuthStore } from './auth.store';
import { CartStore } from './cart.store';

const line = (variantId: string, quantity = 1, unitPrice = 10): CartLine => ({
  productId: 'p1',
  variantId,
  name: 'Tee',
  image: '',
  unitPrice,
  quantity,
});

const sessionFor = (username: string): Session => ({
  accessToken: `token-${username}`,
  user: { id: username, username, displayName: username, email: '', role: UserRole.Customer },
});

class FakeAuthRepository extends AuthRepository {
  public login(credentials: Credentials): Observable<Session> {
    return of(sessionFor(credentials.username));
  }
  public register(command: RegisterCommand): Observable<Session> {
    return of(sessionFor(command.username));
  }
  public changePassword(): Observable<void> {
    return of(undefined);
  }

  public requestPasswordReset(): Observable<void> {
    return of(undefined);
  }

  public resetPassword(): Observable<void> {
    return of(undefined);
  }

  public getConfig(): Observable<AuthConfig> {
    return of({ captchaSiteKey: null, textCaptcha: false, passwordReset: false });
  }

  public getTextCaptcha(): Observable<TextCaptchaChallenge> {
    return of({ id: 'c1', image: 'data:image/svg+xml;base64,PHN2Zy8+' });
  }
}

class MemorySession extends SessionStoragePort {
  public current: Session | null = null;
  public read() {
    return this.current;
  }
  public write(session: Session) {
    this.current = session;
  }
  public clear() {
    this.current = null;
  }
}

class MemoryGuestStorage extends CartStoragePort {
  public lines: CartLine[] = [];
  public read() {
    return this.lines;
  }
  public write(lines: CartLine[]) {
    this.lines = lines;
  }
  public clear() {
    this.lines = [];
  }
}

/** A tiny server: one saved bag per account, priced at 10 per unit. */
class FakeCartRepository extends CartRepository {
  public readonly saved = new Map<string, CartItem[]>();
  public user = '';
  public failing = false;
  public requests: string[] = [];
  /** Variant ids the "catalog" no longer sells; they vanish when a bag is priced. */
  public gone = new Set<string>();

  public get(): Observable<CartLine[]> {
    this.requests.push('get');
    return this.respond(this.saved.get(this.user) ?? []);
  }
  public replace(items: CartItem[]): Observable<CartLine[]> {
    this.requests.push('replace');
    return this.respond(items);
  }
  public price(items: CartItem[]): Observable<CartLine[]> {
    this.requests.push('price');
    if (this.failing) return throwError(() => new Error('offline'));
    return of(items.filter((item) => !this.gone.has(item.variantId)).map((item) => line(item.variantId, item.quantity)));
  }

  public merge(items: CartItem[]): Observable<CartLine[]> {
    this.requests.push('merge');
    const sums = new Map<string, number>();
    for (const item of [...(this.saved.get(this.user) ?? []), ...items]) {
      sums.set(item.variantId, (sums.get(item.variantId) ?? 0) + item.quantity);
    }
    return this.respond([...sums].map(([variantId, quantity]) => ({ variantId, quantity })));
  }

  private respond(items: CartItem[]): Observable<CartLine[]> {
    if (this.failing) return throwError(() => new Error('offline'));
    this.saved.set(this.user, items);
    return of(items.map((item) => line(item.variantId, item.quantity)));
  }
}

describe('CartStore', () => {
  let server: FakeCartRepository;
  let guestStorage: MemoryGuestStorage;
  let session: MemorySession;

  const setup = (signedInAs?: string) => {
    server = new FakeCartRepository();
    guestStorage = new MemoryGuestStorage();
    session = new MemorySession();
    if (signedInAs) {
      session.current = sessionFor(signedInAs);
      server.user = signedInAs;
    }
    TestBed.configureTestingModule({
      providers: [
        { provide: AuthRepository, useClass: FakeAuthRepository },
        { provide: SessionStoragePort, useValue: session },
        { provide: CartRepository, useValue: server },
        { provide: CartStoragePort, useValue: guestStorage },
      ],
    });
    const cart = TestBed.inject(CartStore);
    TestBed.tick();
    return { cart, auth: TestBed.inject(AuthStore) };
  };

  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  describe('bag operations', () => {
    it('merges lines of the same variant and computes totals', () => {
      const { cart } = setup();
      cart.add(line('a', 1, 10));
      cart.add(line('a', 2, 10));
      cart.add(line('b', 1, 5));

      expect(cart.lines().length).toBe(2);
      expect(cart.count()).toBe(4);
      expect(cart.total()).toBe(35);
    });

    it('removes and clears lines', () => {
      const { cart } = setup();
      cart.add(line('a'));
      cart.add(line('b'));
      cart.remove('a');
      expect(cart.lines().map((item) => item.variantId)).toEqual(['b']);

      cart.clear();
      expect(cart.count()).toBe(0);
    });

    it('updates quantities and removes the line when it reaches zero', () => {
      const { cart } = setup();
      cart.add(line('a', 1, 10));
      cart.setQuantity('a', 4);
      expect(cart.count()).toBe(4);
      expect(cart.total()).toBe(40);

      cart.setQuantity('a', 0);
      expect(cart.lines().length).toBe(0);
    });
  });

  describe('as a guest', () => {
    it('remembers the bag on this device and restores it after a reload', () => {
      const first = setup();
      first.cart.add(line('a', 2));
      expect(guestStorage.lines).toEqual([line('a', 2)]);

      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthRepository, useClass: FakeAuthRepository },
          { provide: SessionStoragePort, useValue: new MemorySession() },
          { provide: CartRepository, useValue: server },
          { provide: CartStoragePort, useValue: guestStorage },
        ],
      });
      const reloaded = TestBed.inject(CartStore);
      TestBed.tick();

      expect(reloaded.lines()).toEqual([line('a', 2)]);
      // The bag is checked against the catalog when the page opens, but nothing is saved.
      expect(server.requests).toEqual(['price']);
    });
  });

  describe('signing in', () => {
    it('moves the guest bag into the account when registering, keeping everything', async () => {
      const { cart, auth } = setup();
      server.user = 'newbie';
      cart.add(line('a', 2));
      cart.add(line('b', 1));

      await firstValueFrom(auth.register({ username: 'newbie', password: 'secret-pass-1', email: 'n@x.com' }));
      TestBed.tick();

      expect(cart.lines().map((item) => [item.variantId, item.quantity])).toEqual([['a', 2], ['b', 1]]);
      expect(server.saved.get('newbie')).toEqual([{ variantId: 'a', quantity: 2 }, { variantId: 'b', quantity: 1 }]);
      expect(guestStorage.lines).toEqual([]);
    });

    it('adds the guest bag on top of the bag the account already had', async () => {
      const { cart, auth } = setup();
      server.user = 'ana';
      server.saved.set('ana', [{ variantId: 'a', quantity: 1 }, { variantId: 'z', quantity: 4 }]);
      cart.add(line('a', 2));

      await firstValueFrom(auth.login({ username: 'ana', password: 'x' }));
      TestBed.tick();

      expect(cart.lines().map((item) => [item.variantId, item.quantity])).toEqual([['a', 3], ['z', 4]]);
    });

    it('loads the saved bag when the page opens with a session', () => {
      const saved = new FakeCartRepository();
      saved.user = 'ana';
      saved.saved.set('ana', [{ variantId: 'q', quantity: 3 }]);
      const memory = new MemorySession();
      memory.current = sessionFor('ana');
      TestBed.configureTestingModule({
        providers: [
          { provide: AuthRepository, useClass: FakeAuthRepository },
          { provide: SessionStoragePort, useValue: memory },
          { provide: CartRepository, useValue: saved },
          { provide: CartStoragePort, useValue: new MemoryGuestStorage() },
        ],
      });
      const cart = TestBed.inject(CartStore);
      TestBed.tick();

      expect(cart.lines().map((item) => [item.variantId, item.quantity])).toEqual([['q', 3]]);
    });

    it('keeps the guest bag on this device until the server confirms it, and retries', async () => {
      const { cart, auth } = setup();
      server.user = 'ana';
      server.failing = true;
      cart.add(line('a', 2));

      await firstValueFrom(auth.login({ username: 'ana', password: 'x' }));
      TestBed.tick();
      expect(guestStorage.lines).toEqual([line('a', 2)]);

      server.failing = false;
      vi.advanceTimersByTime(6000);

      expect(server.saved.get('ana')).toEqual([{ variantId: 'a', quantity: 2 }]);
      expect(guestStorage.lines).toEqual([]);
    });

    it('does not overwrite the saved bag before it has been read', async () => {
      const { cart, auth } = setup();
      server.user = 'ana';
      server.saved.set('ana', [{ variantId: 'z', quantity: 4 }]);
      server.failing = true;

      await firstValueFrom(auth.login({ username: 'ana', password: 'x' }));
      TestBed.tick();
      server.requests = [];
      cart.add(line('a', 1));
      vi.advanceTimersByTime(500);

      expect(server.requests).not.toContain('replace');
      expect(server.saved.get('ana')).toEqual([{ variantId: 'z', quantity: 4 }]);

      // Once the server answers, the saved bag and what was added meanwhile end up together.
      server.failing = false;
      vi.advanceTimersByTime(6000);
      vi.advanceTimersByTime(500);
      expect(cart.lines().map((item) => [item.variantId, item.quantity]).sort()).toEqual([['a', 1], ['z', 4]]);
    });

    it('keeps the screen as it is when the server cannot be reached', async () => {
      const { cart, auth } = setup();
      server.user = 'ana';
      server.failing = true;
      cart.add(line('a', 2));

      await firstValueFrom(auth.login({ username: 'ana', password: 'x' }));
      TestBed.tick();

      expect(cart.lines().map((item) => item.variantId)).toEqual(['a']);
    });
  });

  describe('checking the bag against the catalog', () => {
    it('drops lines that are gone, tells the layout once, and remembers the cleaned bag', () => {
      const { cart } = setup();
      cart.add(line('a', 1));
      cart.add(line('b', 1));
      server.gone.add('b');
      const before = cart.adjustments();

      cart.refresh();

      expect(cart.lines().map((item) => item.variantId)).toEqual(['a']);
      expect(cart.adjustments()).toBe(before + 1);
      expect(guestStorage.lines.map((item) => item.variantId)).toEqual(['a']);
    });

    it('stays quiet when nothing changed', () => {
      const { cart } = setup();
      cart.add(line('a', 1));
      const before = cart.adjustments();

      cart.refresh();

      expect(cart.adjustments()).toBe(before);
    });
  });

  describe('as a signed-in customer', () => {
    it('saves changes to the server in a single request after the customer stops clicking', () => {
      const { cart } = setup('ana');
      server.requests = [];

      cart.add(line('a', 1));
      cart.add(line('a', 1));
      cart.add(line('b', 1));
      expect(server.requests).toEqual([]);

      vi.advanceTimersByTime(500);

      expect(server.requests).toEqual(['replace']);
      expect(server.saved.get('ana')).toEqual([{ variantId: 'a', quantity: 2 }, { variantId: 'b', quantity: 1 }]);
      expect(guestStorage.lines).toEqual([]);
    });

    it('empties the screen on sign-out so the next person starts clean, but keeps the saved bag', () => {
      const { cart, auth } = setup('ana');
      cart.add(line('a', 2));
      vi.advanceTimersByTime(500);

      auth.logout();
      TestBed.tick();

      expect(cart.lines()).toEqual([]);
      expect(guestStorage.lines).toEqual([]);
      expect(server.saved.get('ana')).toEqual([{ variantId: 'a', quantity: 2 }]);
    });

    it('never saves a pending change to the server after signing out', () => {
      const { cart, auth } = setup('ana');
      server.requests = [];
      cart.add(line('a', 1));

      auth.logout();
      TestBed.tick();
      vi.advanceTimersByTime(500);

      expect(server.requests).toEqual([]);
    });
  });
});
