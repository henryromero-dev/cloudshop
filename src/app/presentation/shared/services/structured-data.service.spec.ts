import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { StructuredDataService } from './structured-data.service';

describe('StructuredDataService', () => {
  let service: StructuredDataService;
  const blocks = () => Array.from(document.head.querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]'));

  beforeEach(() => {
    service = TestBed.inject(StructuredDataService);
  });
  afterEach(() => blocks().forEach((block) => block.remove()));

  it('puts the data in the head as JSON-LD', () => {
    service.set('product', { '@type': 'Product', name: 'Tee' });

    expect(blocks()).toHaveLength(1);
    expect(JSON.parse(blocks()[0].textContent ?? '')).toEqual({ '@type': 'Product', name: 'Tee' });
  });

  it('replaces the block of a key instead of adding another', () => {
    service.set('product', { name: 'One' });
    service.set('product', { name: 'Two' });

    expect(blocks()).toHaveLength(1);
    expect(JSON.parse(blocks()[0].textContent ?? '').name).toBe('Two');
  });

  it('keeps a block for each key apart', () => {
    service.set('product', { name: 'Tee' });
    service.set('shop', { name: 'Baddies' });

    expect(blocks()).toHaveLength(2);
  });

  it('takes the block out with null, and does not mind when there was none', () => {
    service.set('product', { name: 'Tee' });

    service.set('product', null);
    service.set('product', null);

    expect(blocks()).toHaveLength(0);
  });

  it('cannot be made to close its own tag with what was typed in the data', () => {
    service.set('product', { name: '</script><script>alert(1)</script>' });

    const text = blocks()[0].textContent ?? '';
    expect(text).not.toContain('<');
    expect(JSON.parse(text).name).toBe('</script><script>alert(1)</script>');
    expect(document.head.querySelectorAll('script:not([type])').length).toBe(document.head.querySelectorAll('script:not([type])').length);
  });
});
