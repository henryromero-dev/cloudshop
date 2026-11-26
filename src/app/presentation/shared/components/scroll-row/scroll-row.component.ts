import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';

/** How much of the visible width one press of an arrow moves: less than all of it, so the eye keeps its place. */
const STEP = 0.8;
/** Scroll positions can be fractions of a pixel (zoom, dense screens): this close to an end counts as the end. */
const SLACK = 2;

/**
 * A sideways row without a scrollbar, with an arrow on each side that only shows while there is more to see that way.
 * Swiping, the trackpad and the keyboard keep working as in any scrolling row.
 *
 * Tune it with CSS variables: `--scroll-row-gap`, `--scroll-row-padding-top` and `--scroll-row-arrow-top`
 * (the height, from the top, the arrows are centered on).
 */
@Component({
  selector: 'cs-scroll-row',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatIconModule, TranslocoPipe],
  templateUrl: './scroll-row.component.html',
  styleUrl: './scroll-row.component.scss',
})
export class ScrollRowComponent {
  private readonly track = viewChild.required<ElementRef<HTMLElement>>('track');

  public readonly canGoBack = signal(false);
  public readonly canGoForward = signal(false);

  constructor() {
    const destroyRef = inject(DestroyRef);
    // Browser only: there are no sizes to measure while the server draws the page.
    afterNextRender(() => {
      const element = this.track().nativeElement;
      this.measure();
      // The width changes with the window; the content, when items arrive or leave.
      const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => this.measure());
      resize?.observe(element);
      const mutation = new MutationObserver(() => this.measure());
      mutation.observe(element, { childList: true, subtree: true, characterData: true });
      destroyRef.onDestroy(() => {
        resize?.disconnect();
        mutation.disconnect();
      });
    });
  }

  public measure(): void {
    const { scrollLeft, clientWidth, scrollWidth } = this.track().nativeElement;
    this.canGoBack.set(scrollLeft > SLACK);
    this.canGoForward.set(scrollLeft + clientWidth < scrollWidth - SLACK);
  }

  public move(direction: -1 | 1): void {
    const element = this.track().nativeElement;
    element.scrollBy({ left: direction * element.clientWidth * STEP, behavior: 'smooth' });
  }
}
