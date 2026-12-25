import { Observable } from 'rxjs';
import { Color, Gender, Size } from '../model/catalog.model';
import { MrwAgency } from '../model/venezuela.model';

export abstract class ReferenceDataRepository {
  abstract listColors(): Observable<Color[]>;
  abstract listSizes(): Observable<Size[]>;
  abstract listGenders(): Observable<Gender[]>;
  abstract listMrwAgencies(): Observable<MrwAgency[]>;
}
