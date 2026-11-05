import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Category, CategoryInput } from '../../core/model/catalog.model';
import { Page, PageRequest } from '../../core/model/page.model';
import { CategoryRepository } from '../../core/ports/category.repository';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';

@Injectable()
export class HttpCategoryRepository extends CategoryRepository {
  private readonly api = inject(ApiClient);

  public list(request: PageRequest): Observable<Page<Category>> {
    return this.api.get<Page<Category>>('/admin/categories', { params: { ...request } });
  }

  public listAll(): Observable<Category[]> {
    return this.api.get<Category[]>('/categories');
  }

  public listFeatured(limit: number): Observable<Category[]> {
    return this.api.get<Category[]>('/categories/featured', { params: { limit } });
  }

  public getById(id: string): Observable<Category | null> {
    return this.api.get<Category>(`/admin/categories/${id}`).pipe(nullIfNotFound());
  }

  public save(input: CategoryInput): Observable<Category> {
    const { id, ...body } = input;
    return id
      ? this.api.put<Category>(`/admin/categories/${id}`, body)
      : this.api.post<Category>('/admin/categories', body);
  }

  public delete(id: string): Observable<void> {
    return this.api.delete(`/admin/categories/${id}`);
  }
}
