import { DOCUMENT } from '@angular/common';
import { Injector, afterNextRender, effect, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';

/**
 * Scrolls to the element with `id`, once, when the page was opened with that fragment (`/orders/1#chat`) and `ready`
 * says the element is there. Links into a part of a screen land on it instead of the top of the page. Needs an
 * injection context, like a constructor.
 */
export function scrollToFragment(fragment: string, id: string, ready: () => boolean): void {
  const document = inject(DOCUMENT);
  const injector = inject(Injector);
  const requested = toSignal(inject(ActivatedRoute).fragment, { initialValue: null });
  let done = false;

  effect(() => {
    if (requested() === fragment && ready() && !done) {
      done = true;
      afterNextRender(() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), { injector });
    }
  });
}
