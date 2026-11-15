import { AbstractControl, ValidationErrors, Validators } from '@angular/forms';

/** The most addresses the store notifies about a purchase. Mirrors the API. */
export const MAX_NOTIFICATION_EMAILS = 10;

/** The addresses in a list typed with commas (or semicolons), without blanks or repeats. */
export function parseEmailList(text: string | null | undefined): string[] {
  const seen = new Set<string>();
  return (text ?? '')
    .split(/[,;]/)
    .map((email) => email.trim())
    .filter((email) => {
      const key = email.toLowerCase();
      if (!email || seen.has(key)) {
        return false;
      }
      seen.add(key);
      return true;
    });
}

/** Valid when empty, or when every address in the list is an email and there are not too many. */
export function emailListValidator(control: AbstractControl): ValidationErrors | null {
  const emails = parseEmailList(control.value as string);
  if (emails.length > MAX_NOTIFICATION_EMAILS) {
    return { emailListTooLong: { max: MAX_NOTIFICATION_EMAILS } };
  }
  const invalid = emails.find((email) => Validators.email({ value: email } as AbstractControl));
  return invalid ? { emailList: { invalid } } : null;
}
