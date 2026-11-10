import { DOCUMENT, Location } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  afterNextRender,
  afterRenderEffect,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChildren,
} from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { TranslocoPipe } from '@jsverse/transloco';
import { safeResource } from '../../../application/safe-resource';
import { pageIndexFrom, renderWindow } from '../../../core/model/magazine-reader';
import { MagazineRepository } from '../../../core/ports/magazine.repository';
import { MagazinePageComponent } from '../../shared/components/magazine-page/magazine-page.component';

const DEFAULT_STICKY_PX = 72;

@Component({
  selector: 'cs-magazine',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [MatButtonModule, MatIconModule, TranslocoPipe, MagazinePageComponent],
  templateUrl: './magazine.component.html',
  styleUrl: './magazine.component.scss',
})
export class MagazineComponent {
  private readonly repository = inject(MagazineRepository);
  private readonly location = inject(Location);
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);

  public readonly page = input<string>();

  private readonly slides = viewChildren<ElementRef<HTMLElement>>('slide');
  protected readonly stickyOffset = signal(DEFAULT_STICKY_PX);

  private readonly resource = safeResource({ stream: () => this.repository.listPublished() });
  protected readonly pages = computed(() => this.resource.value() ?? []);
  protected readonly total = computed(() => this.pages().length);
  protected readonly isLoading = this.resource.isLoading;

  protected readonly currentIndex = linkedSignal(() => pageIndexFrom(this.page(), this.total()));
  protected readonly rendered = computed(() => renderWindow(this.currentIndex(), this.total()));
  protected readonly progress = computed(() => (this.total() === 0 ? 0 : ((this.currentIndex() + 1) / this.total()) * 100));
  protected readonly isFirst = computed(() => this.currentIndex() === 0);
  protected readonly isLast = computed(() => this.currentIndex() >= this.total() - 1);

  private positioned = false;

  constructor() {
    afterNextRender(() => {
      const bar = this.document.querySelector('.navbar');
      if (bar) {
        this.stickyOffset.set(Math.round(bar.getBoundingClientRect().height));
      }
      let pending = false;
      const onScroll = () => {
        if (pending) {
          return;
        }
        pending = true;
        requestAnimationFrame(() => {
          pending = false;
          this.syncCurrent();
        });
      };
      window.addEventListener('scroll', onScroll, { passive: true });
      this.destroyRef.onDestroy(() => window.removeEventListener('scroll', onScroll));
    });
    afterRenderEffect(() => {
      if (this.positioned || this.total() === 0) {
        return;
      }
      this.positioned = true;
      if (this.currentIndex() > 0) {
        this.slides()[this.currentIndex()]?.nativeElement.scrollIntoView({ block: 'start', behavior: 'instant' });
      }
    });
  }

  protected go(step: number): void {
    const target = this.slides()[Math.min(Math.max(this.currentIndex() + step, 0), this.total() - 1)];
    target?.nativeElement.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  private syncCurrent(): void {
    const middle = window.innerHeight / 2;
    let index = 0;
    this.slides().forEach((slide, position) => {
      if (slide.nativeElement.getBoundingClientRect().top <= middle) {
        index = position;
      }
    });
    if (index !== this.currentIndex()) {
      this.currentIndex.set(index);
      this.location.replaceState(`/magazine/${index + 1}`);
    }
  }
}
