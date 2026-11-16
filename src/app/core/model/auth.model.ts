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
  /** Picture id and what the visitor typed from it. Needed when the API turns the character check on. */
  textCaptchaId?: string;
  textCaptchaAnswer?: string;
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
  /** Whether the sign-up also asks to type the characters of a picture. */
  textCaptcha: boolean;
  /** Whether a forgotten password can be recovered with a code sent by email (there is an email provider). */
  passwordReset: boolean;
}

/** A picture of random characters to read back; `id` goes with the answer. */
export interface TextCaptchaChallenge {
  id: string;
  image: string;
}

export interface ChangePasswordCommand {
  currentPassword: string;
  newPassword: string;
}

export interface ResetPasswordCommand {
  /** Username or email of the account. */
  login: string;
  /** The six digits that were sent by email. */
  code: string;
  newPassword: string;
}
