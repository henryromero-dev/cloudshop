import { Injectable, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { Observable, filter, from, map, switchMap } from 'rxjs';
import type { MediaLibraryComponent } from '../components/media-library/media-library.component';

@Injectable({ providedIn: 'root' })
export class MediaLibraryService {
  private readonly dialog = inject(MatDialog);

  public pick(): Observable<string> {
    return from(import('../components/media-library/media-library.component')).pipe(
      switchMap(({ MediaLibraryComponent: component }) =>
        this.dialog
          .open<MediaLibraryComponent, void, string>(component, { width: '960px', maxWidth: '96vw', maxHeight: '90vh' })
          .afterClosed(),
      ),
      map((url) => url ?? ''),
      filter((url) => url !== ''),
    );
  }
}
