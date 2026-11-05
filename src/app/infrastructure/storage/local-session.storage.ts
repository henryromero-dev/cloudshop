import { Injectable } from '@angular/core';
import { Session, UserRole } from '../../core/model/auth.model';
import { SessionStoragePort } from '../../core/ports/token-storage.port';

const STORAGE_KEY = 'baddies.session';

/** A stored session is only trusted when it has the shape the app relies on (it may come from an older version). */
const isSession = (value: unknown): value is Session => {
  const session = value as Partial<Session> | null;
  const user = session?.user;
  return (
    typeof session?.accessToken === 'string' &&
    !!user &&
    typeof user.id === 'string' &&
    typeof user.username === 'string' &&
    (Object.values(UserRole) as string[]).includes(user.role)
  );
};

@Injectable()
export class LocalSessionStorage extends SessionStoragePort {
  public read(): Session | null {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      return isSession(parsed) ? parsed : null;
    } catch {
      return null;
    }
  }

  public write(session: Session): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    } catch {
      return;
    }
  }

  public override onExternalChange(listener: () => void): () => void {
    if (typeof window === 'undefined') {
      return () => undefined;
    }
    const handler = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        listener();
      }
    };
    window.addEventListener('storage', handler);
    return () => window.removeEventListener('storage', handler);
  }

  public clear(): void {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      return;
    }
  }
}
