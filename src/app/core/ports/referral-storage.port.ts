export abstract class ReferralStoragePort {
  abstract read(): string | null;
  abstract write(code: string): void;
  abstract clear(): void;
}
