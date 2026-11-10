import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PageDocument, emptyDocument, newShapeElement } from '../../../../core/model/magazine.model';
import { EditorPreviewService } from './editor-preview.service';

const docWith = (duration: number, delay: number): PageDocument => ({
  ...emptyDocument(),
  elements: [{ ...newShapeElement(), animation: { type: 'fade', duration, delay } }],
});

describe('EditorPreviewService', () => {
  let service: EditorPreviewService;

  beforeEach(() => {
    vi.useFakeTimers();
    service = new EditorPreviewService();
  });

  afterEach(() => {
    service.ngOnDestroy();
    vi.useRealTimers();
  });

  it('plays for as long as the page needs, plus a short tail', () => {
    service.play(docWith(600, 400));
    expect(service.previewing()).toBe(true);

    vi.advanceTimersByTime(1000);
    expect(service.previewing()).toBe(true);
    vi.advanceTimersByTime(400);
    expect(service.previewing()).toBe(false);
  });

  it('does nothing when no element is animated', () => {
    service.play(emptyDocument());
    service.play({ ...emptyDocument(), elements: [newShapeElement()] });
    expect(service.previewing()).toBe(false);
  });

  it('ignores a second play while one is running', () => {
    service.play(docWith(600, 0));
    vi.advanceTimersByTime(500);
    service.play(docWith(3000, 0));
    vi.advanceTimersByTime(500);
    expect(service.previewing()).toBe(false);
  });
});
