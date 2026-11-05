import { Directive, ElementRef, OnDestroy, OnInit, inject, signal } from '@angular/core';

@Directive({
  selector: '[csInView]',
  standalone: true,
  exportAs: 'csInView',
})
export class InViewDirective implements OnInit, OnDestroy {
  private readonly element = inject<ElementRef<HTMLElement>>(ElementRef);
  private observer: IntersectionObserver | null = null;

  public readonly inView = signal(false);

  public ngOnInit(): void {
    if (typeof IntersectionObserver === 'undefined') {
      this.inView.set(true);
      return;
    }
    this.observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          this.inView.set(true);
          this.observer?.disconnect();
        }
      },
      { threshold: 0.1 },
    );
    this.observer.observe(this.element.nativeElement);
  }

  public ngOnDestroy(): void {
    this.observer?.disconnect();
  }
}
