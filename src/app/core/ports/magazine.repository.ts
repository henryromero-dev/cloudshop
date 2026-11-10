import { Observable } from 'rxjs';
import { MagazinePage, MagazinePageChanges, PublicMagazinePage } from '../model/magazine.model';

export abstract class MagazineRepository {
  abstract listPublished(): Observable<PublicMagazinePage[]>;
  abstract listAll(): Observable<MagazinePage[]>;
  abstract get(id: string): Observable<MagazinePage>;
  abstract create(title: string): Observable<MagazinePage>;
  abstract update(id: string, changes: MagazinePageChanges): Observable<MagazinePage>;
  abstract delete(id: string): Observable<void>;
}
