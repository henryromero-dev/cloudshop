import { Injectable } from '@angular/core';
import { PreloadingStrategy, Route } from '@angular/router';
import { Observable, of } from 'rxjs';

/**
 * Downloads every page's code in the background once the app is up, so moving between pages is instant
 * (the page's own loader covers the wait for its data). A route opts out with `data: { preload: false }`.
 */
@Injectable({ providedIn: 'root' })
export class AppPreloadStrategy implements PreloadingStrategy {
  public preload(route: Route, load: () => Observable<unknown>): Observable<unknown> {
    return route.data?.['preload'] === false ? of(null) : load();
  }
}
