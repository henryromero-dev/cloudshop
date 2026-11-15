import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { describe, expect, it } from 'vitest';
import { UnsavedChanges } from '../../../application/state/unsaved-changes';
import { UnsavedChangesDirective } from './unsaved-changes.directive';

@Component({
  standalone: true,
  imports: [UnsavedChangesDirective],
  template: `
    @if (shown()) {
      <form [csUnsavedChanges]="dirty()"></form>
    }
  `,
})
class Screen {
  public readonly dirty = signal(false);
  public readonly shown = signal(true);
}

describe('UnsavedChangesDirective', () => {
  const open = (): ComponentFixture<Screen> => {
    const fixture = TestBed.createComponent(Screen);
    fixture.detectChanges();
    return fixture;
  };
  const closing = () => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  };

  it('tells the registry what the screen holds, as it changes', () => {
    const fixture = open();
    const registry = TestBed.inject(UnsavedChanges);
    expect(registry.hasUnsaved()).toBe(false);

    fixture.componentInstance.dirty.set(true);
    fixture.detectChanges();
    expect(registry.hasUnsaved()).toBe(true);

    fixture.componentInstance.dirty.set(false);
    fixture.detectChanges();
    expect(registry.hasUnsaved()).toBe(false);
  });

  it('makes the browser ask before closing the tab, but only while there is something to lose', () => {
    const fixture = open();
    expect(closing()).toBe(false);

    fixture.componentInstance.dirty.set(true);
    fixture.detectChanges();
    expect(closing()).toBe(true);
  });

  it('stops answering once its part of the screen is gone, so it cannot hold the user back from a page it is not on', () => {
    const fixture = open();
    fixture.componentInstance.dirty.set(true);
    fixture.detectChanges();
    const registry = TestBed.inject(UnsavedChanges);
    expect(registry.hasUnsaved()).toBe(true);

    fixture.componentInstance.shown.set(false);
    fixture.detectChanges();

    expect(registry.hasUnsaved()).toBe(false);
    expect(closing()).toBe(false);
  });
});
