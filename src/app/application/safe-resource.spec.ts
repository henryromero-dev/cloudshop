import { TestBed } from '@angular/core/testing';
import { Observable, of, throwError } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { safeResource } from './safe-resource';

const settle = async () => {
  TestBed.tick();
  await Promise.resolve();
  await new Promise((resolve) => setTimeout(resolve));
  TestBed.tick();
};

const build = (source: Observable<string>) =>
  TestBed.runInInjectionContext(() => safeResource({ stream: () => source }));

describe('safeResource', () => {
  it('exposes the value of a successful request', async () => {
    const resource = build(of('ok'));
    await settle();

    expect(resource.value()).toBe('ok');
    expect(resource.status()).toBe('resolved');
  });

  it('can be read without throwing when the request fails, leaving no value', async () => {
    const resource = build(throwError(() => new Error('boom')));
    await settle();

    expect(() => resource.value()).not.toThrow();
    expect(resource.value()).toBeUndefined();
    expect(resource.hasValue()).toBe(false);
  });
});
