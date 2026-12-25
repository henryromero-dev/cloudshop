import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, shareReplay } from 'rxjs';
import { Color, Gender, Size } from '../../core/model/catalog.model';
import { MrwAgency } from '../../core/model/venezuela.model';
import { ReferenceDataRepository } from '../../core/ports/reference-data.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpReferenceDataRepository extends ReferenceDataRepository {
  private readonly api = inject(ApiClient);
  private mrwAgencies$?: Observable<MrwAgency[]>;

  public listColors(): Observable<Color[]> {
    return this.api.get<Color[]>('/reference-data/colors');
  }

  public listSizes(): Observable<Size[]> {
    return this.api.get<Size[]>('/reference-data/sizes');
  }

  public listGenders(): Observable<Gender[]> {
    return this.api.get<Gender[]>('/reference-data/genders');
  }

  public listMrwAgencies(): Observable<MrwAgency[]> {
    this.mrwAgencies$ ??= this.api
      .get<MrwAgency[]>('/reference-data/mrw-agencies', {
        context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true),
      })
      .pipe(
        catchError(() => of([])),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    return this.mrwAgencies$;
  }
}
