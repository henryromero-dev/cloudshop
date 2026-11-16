import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';

const BACKSLASH = String.fromCharCode(0x5c);
const LINE_SEPARATOR = String.fromCharCode(0x2028);
const PARAGRAPH_SEPARATOR = String.fromCharCode(0x2029);

/** Keeps the text from closing the script early (`<`) and from breaking old JavaScript parsers (the two line separators). */
const escapeForScript = (json: string): string =>
  json
    .split('<')
    .join(`${BACKSLASH}u003c`)
    .split(LINE_SEPARATOR)
    .join(`${BACKSLASH}u2028`)
    .split(PARAGRAPH_SEPARATOR)
    .join(`${BACKSLASH}u2029`);

/**
 * Puts structured data (JSON-LD) in the head of the page for search engines, one block per key, and takes it out
 * again. Characters that could close the script tag early are escaped, since the data comes from what admins and
 * customers typed.
 */
@Injectable({ providedIn: 'root' })
export class StructuredDataService {
  private readonly document = inject(DOCUMENT);

  /** Sets the block with that key, or removes it when `data` is `null`. */
  public set(key: string, data: Record<string, unknown> | null): void {
    const existing = this.document.head.querySelector<HTMLScriptElement>(`script[data-structured="${key}"]`);
    if (data === null) {
      existing?.remove();
      return;
    }
    const script = existing ?? this.document.createElement('script');
    script.type = 'application/ld+json';
    script.dataset['structured'] = key;
    script.textContent = escapeForScript(JSON.stringify(data));
    if (!existing) {
      this.document.head.appendChild(script);
    }
  }
}
