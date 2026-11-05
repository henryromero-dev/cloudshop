import { Observable } from 'rxjs';
import { Category, CategoryInput } from '../model/catalog.model';
import { Page, PageRequest } from '../model/page.model';

export abstract class CategoryRepository {
  abstract list(request: PageRequest): Observable<Page<Category>>;
  abstract listAll(): Observable<Category[]>;
  abstract listFeatured(limit: number): Observable<Category[]>;
  abstract getById(id: string): Observable<Category | null>;
  abstract save(input: CategoryInput): Observable<Category>;
  abstract delete(id: string): Observable<void>;
}
