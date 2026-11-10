import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { shapePathOf } from '../../../../core/model/magazine-shapes';
import { backgroundLayers, elementStyle, motionOf, StyleMap } from '../../../../core/model/magazine-render';
import { ImageElement, PageDocument, ShapeElement, TextElement } from '../../../../core/model/magazine.model';
import { RichTextPipe } from '../../pipes/rich-text.pipe';

type ElementView = {
  id: string;
  style: StyleMap;
  hidden: boolean;
  shapePath: string | null;
  motionClass: string;
  motionStyle: StyleMap;
} & (
  | { kind: 'text'; element: TextElement }
  | { kind: 'image'; element: ImageElement }
  | { kind: 'shape'; element: ShapeElement }
);

const REVEAL_THRESHOLD = 0.25;

@Component({
  selector: 'cs-magazine-page',
  changeDetection: ChangeDetectionStrategy.OnPush,
  encapsulation: ViewEncapsulation.None,
  standalone: true,
  imports: [RichTextPipe],
  templateUrl: './magazine-page.component.html',
  styleUrl: './magazine-page.component.scss',
})
export class MagazinePageComponent {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly destroyRef = inject(DestroyRef);

  public readonly doc = input.required<PageDocument>();
  public readonly eager = input(false);
  public readonly hideIds = input<readonly string[]>([]);
  public readonly animate = input(false);
  public readonly autoplay = input(false);

  private readonly seen = signal(false);

  protected readonly revealed = computed(() => this.autoplay() || this.seen());
  protected readonly layers = computed(() => backgroundLayers(this.doc().background));
  protected readonly items = computed<ElementView[]>(() => {
    const concealed = new Set(this.hideIds());
    const animated = this.animate();
    return this.doc().elements.map((element, index) => {
      const motion = animated ? motionOf(element) : null;
      return {
        id: element.id,
        kind: element.type,
        element,
        style: elementStyle(element, index),
        hidden: concealed.has(element.id),
        shapePath: element.type === 'shape' ? shapePathOf(element.shape) : null,
        motionClass: motion?.className ?? '',
        motionStyle: motion?.style ?? {},
      };
    }) as ElementView[];
  });

  constructor() {
    afterNextRender(() => {
      if (!this.animate() || typeof IntersectionObserver === 'undefined') {
        this.seen.set(true);
        return;
      }
      const observer = new IntersectionObserver(
        (entries) => {
          if (entries.some((entry) => entry.isIntersecting)) {
            this.seen.set(true);
            observer.disconnect();
          }
        },
        { threshold: REVEAL_THRESHOLD },
      );
      observer.observe(this.host.nativeElement);
      this.destroyRef.onDestroy(() => observer.disconnect());
    });
  }
}
