import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CookieConsentService } from './cookie-consent.service';

const KEY = 'baddies.consent';

describe('CookieConsentService', () => {
  const create = () => {
    TestBed.resetTestingModule();
    return TestBed.inject(CookieConsentService);
  };

  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  it('starts undecided: it owes the visitor the banner and allows no analytics', () => {
    const consent = create();

    expect(consent.decided()).toBe(false);
    expect(consent.needsAttention()).toBe(true);
    expect(consent.analyticsAllowed()).toBe(false);
  });

  it('allows analytics only after the visitor accepts, and remembers it', () => {
    create().acceptAll();

    const next = create();
    expect(next.decided()).toBe(true);
    expect(next.analyticsAllowed()).toBe(true);
    expect(next.needsAttention()).toBe(false);
  });

  it('remembers a refusal and does not ask again', () => {
    create().rejectOptional();

    const next = create();
    expect(next.decided()).toBe(true);
    expect(next.analyticsAllowed()).toBe(false);
    expect(next.needsAttention()).toBe(false);
  });

  it('lets the visitor review and change the decision', () => {
    const consent = create();
    consent.acceptAll();

    consent.review();
    expect(consent.needsAttention()).toBe(true);

    consent.save(false);
    expect(consent.analyticsAllowed()).toBe(false);
    expect(consent.needsAttention()).toBe(false);
    expect(JSON.parse(localStorage.getItem(KEY) ?? '{}')).toMatchObject({ v: 1, analytics: false });
  });

  it('asks again when the stored choice is corrupted or from another version', () => {
    localStorage.setItem(KEY, '{broken');
    expect(create().decided()).toBe(false);

    localStorage.setItem(KEY, JSON.stringify({ v: 0, analytics: true, at: 'x' }));
    expect(create().decided()).toBe(false);

    localStorage.setItem(KEY, JSON.stringify({ v: 1, analytics: 'yes', at: 'x' }));
    expect(create().decided()).toBe(false);
  });

  it('still works for the session when the browser blocks storage', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    const consent = create();

    consent.acceptAll();
    expect(consent.analyticsAllowed()).toBe(true);
  });
});
