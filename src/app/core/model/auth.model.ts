export const UserRole = {
  Admin: 'admin',
  Customer: 'customer',
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

export interface AuthUser {
  id: string;
  username: string;
  displayName: string;
  email: string;
  role: UserRole;
}

export interface Session {
  accessToken: string;
  user: AuthUser;
}

export interface Credentials {
  username: string;
  password: string;
}

export class InvalidCredentialsError extends Error {
  constructor() {
    super('invalid_credentials');
    this.name = 'InvalidCredentialsError';
  }
}

export interface RegisterCommand {
  username: string;
  password: string;
  email?: string;
  displayName?: string;
  captchaToken?: string;
}

export class RegistrationConflictError extends Error {
  constructor(public readonly field: 'username' | 'email') {
    super(`${field}_taken`);
    this.name = 'RegistrationConflictError';
  }
}

/** What the sign-up page needs to know about the API. */
export interface AuthConfig {
  /** Public key of the bot check, or `null` when the API does not ask for one. */
  captchaSiteKey: string | null;
}
