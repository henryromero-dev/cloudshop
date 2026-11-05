import { ResourceRef } from '@angular/core';
import { RxResourceOptions, rxResource } from '@angular/core/rxjs-interop';
import { catchError, of } from 'rxjs';

/**
 * `rxResource` that never throws when read.
 *
 * A plain resource throws from `value()` once its request fails, which takes down every computed signal and template
 * reading it. Here a failed request just leaves the value `undefined` (screens already handle "no data yet"),
 * and the user is told what went wrong by the global HTTP error interceptor.
 */
export function safeResource<T, R>(options: RxResourceOptions<T, R>): ResourceRef<T | undefined> {
  const { stream, ...rest } = options;
  return rxResource<T | undefined, R>({
    ...rest,
    stream: (context) => stream(context).pipe(catchError(() => of(undefined))),
  } as RxResourceOptions<T | undefined, R>);
}
