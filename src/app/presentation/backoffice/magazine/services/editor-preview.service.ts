import { Injectable, OnDestroy, signal } from '@angular/core';
import { animationLength } from '../../../../core/model/magazine-render';
import { PageDocument } from '../../../../core/model/magazine.model';

const TAIL_MS = 300;

@Injectable()
export class EditorPreviewService implements OnDestroy {
  public readonly previewing = signal(false);

  private timer: ReturnType<typeof setTimeout> | null = null;

  public play(doc: PageDocument): void {
    const length = animationLength(doc.elements);
    if (length === 0 || this.previewing()) {
      return;
    }
    this.previewing.set(true);
    this.timer = setTimeout(() => this.previewing.set(false), length + TAIL_MS);
  }

  public ngOnDestroy(): void {
    if (this.timer) {
      clearTimeout(this.timer);
    }
  }
}
