import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { scrollToFragment } from './scroll-to-fragment';

@Component({ standalone: true, template: '<section id="target"></section>' })
class Screen {
  public readonly ready = signal(false);
  constructor() {
    scrollToFragment('chat', 'target', () => this.ready());
  }
}

describe('scrollToFragment', () => {
  const scrollIntoView = vi.fn();
  const open = (fragment: string | null) => {
    TestBed.configureTestingModule({ providers: [{ provide: ActivatedRoute, useValue: { fragment: of(fragment) } }] });
    const fixture = TestBed.createComponent(Screen);
    fixture.detectChanges();
    return fixture;
  };
  const settle = async (fixture: ReturnType<typeof open>) => {
    TestBed.tick();
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(() => {
    scrollIntoView.mockClear();
    Element.prototype.scrollIntoView = scrollIntoView;
  });
  afterEach(() => vi.restoreAllMocks());

  it('waits until what it scrolls to is there', async () => {
    const fixture = open('chat');
    await settle(fixture);
    expect(scrollIntoView).not.toHaveBeenCalled();

    fixture.componentInstance.ready.set(true);
    await settle(fixture);

    expect(scrollIntoView).toHaveBeenCalledOnce();
    expect(scrollIntoView).toHaveBeenCalledWith({ behavior: 'smooth', block: 'start' });
  });

  it('scrolls once, however many times the screen changes after that', async () => {
    const fixture = open('chat');
    fixture.componentInstance.ready.set(true);
    await settle(fixture);

    fixture.componentInstance.ready.set(false);
    await settle(fixture);
    fixture.componentInstance.ready.set(true);
    await settle(fixture);

    expect(scrollIntoView).toHaveBeenCalledOnce();
  });

  it.each([null, 'summary'])('does nothing when the page was opened with %s as its fragment', async (fragment) => {
    const fixture = open(fragment);
    fixture.componentInstance.ready.set(true);
    await settle(fixture);

    expect(scrollIntoView).not.toHaveBeenCalled();
  });
});
