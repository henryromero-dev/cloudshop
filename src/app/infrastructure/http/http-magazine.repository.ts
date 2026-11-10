import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { MagazinePage, MagazinePageChanges, PublicMagazinePage } from '../../core/model/magazine.model';
import { MagazineRepository } from '../../core/ports/magazine.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpMagazineRepository extends MagazineRepository {
  private readonly api = inject(ApiClient);

  public listPublished(): Observable<PublicMagazinePage[]> {
    return this.api
      .get<{ pages: PublicMagazinePage[] }>('/magazine', { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) })
      .pipe(map((response) => response.pages));
  }

  public listAll(): Observable<MagazinePage[]> {
    return this.api.get<MagazinePage[]>('/admin/magazine/pages');
  }

  public get(id: string): Observable<MagazinePage> {
    return this.api.get<MagazinePage>(`/admin/magazine/pages/${id}`);
  }

  public create(title: string): Observable<MagazinePage> {
    return this.api.post<MagazinePage>('/admin/magazine/pages', { title });
  }

  public update(id: string, changes: MagazinePageChanges): Observable<MagazinePage> {
    return this.api.put<MagazinePage>(`/admin/magazine/pages/${id}`, changes);
  }

  public delete(id: string): Observable<void> {
    return this.api.delete(`/admin/magazine/pages/${id}`);
  }
}
