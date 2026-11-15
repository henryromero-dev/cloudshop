import { FormControl } from '@angular/forms';
import { describe, expect, it } from 'vitest';
import { emailListValidator, parseEmailList } from './email-list';

const check = (value: string) => emailListValidator(new FormControl(value));

describe('email list', () => {
  it('splits on commas and semicolons, trimming blanks and repeats', () => {
    expect(parseEmailList(' a@x.com,, B@x.com ; A@X.com ')).toEqual(['a@x.com', 'B@x.com']);
    expect(parseEmailList(null)).toEqual([]);
  });

  it.each(['', '  ', 'a@x.com', 'a@x.com, b@x.com', 'a@x.com,'])('accepts %j', (value) => {
    expect(check(value)).toBeNull();
  });

  it('names the address that is not one', () => {
    expect(check('a@x.com, nope')).toEqual({ emailList: { invalid: 'nope' } });
  });

  it('refuses more addresses than the store notifies', () => {
    const many = Array.from({ length: 11 }, (_, i) => `a${i}@x.com`).join(',');
    expect(check(many)).toEqual({ emailListTooLong: { max: 10 } });
  });
});
