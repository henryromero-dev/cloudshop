import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Color, Gender, Size } from '../../core/model/catalog.model';
import { ReferenceDataRepository } from '../../core/ports/reference-data.repository';
import { ApiClient } from './api-client';

@Injectable()
export class HttpReferenceDataRepository extends ReferenceDataRepository {
  private readonly api = inject(ApiClient);

  public listColors(): Observable<Color[]> {
    return this.api.get<Color[]>('/reference-data/colors');
  }

  public listSizes(): Observable<Size[]> {
    return this.api.get<Size[]>('/reference-data/sizes');
  }

  public listGenders(): Observable<Gender[]> {
    return this.api.get<Gender[]>('/reference-data/genders');
  }
}
