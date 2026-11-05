import { Session } from '../model/auth.model';

export abstract class SessionStoragePort {
  abstract read(): Session | null;
  abstract write(session: Session): void;
  abstract clear(): void;
  /** Calls `listener` when the session is changed from outside this tab (signing out in another tab). Returns how to stop listening. */
  onExternalChange(_listener: () => void): () => void {
    return () => undefined;
  }
}
