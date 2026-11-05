import { Observable } from 'rxjs';
import { Color, Gender, Size } from '../model/catalog.model';

export abstract class ReferenceDataRepository {
  abstract listColors(): Observable<Color[]>;
  abstract listSizes(): Observable<Size[]>;
  abstract listGenders(): Observable<Gender[]>;
}
