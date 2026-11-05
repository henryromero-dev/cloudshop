import { Observable } from 'rxjs';
import { Page, PageRequest } from '../model/page.model';
import { Customer, CustomerInput } from '../model/sales.model';

export abstract class CustomerRepository {
  abstract list(request: PageRequest): Observable<Page<Customer>>;
  abstract listAll(): Observable<Customer[]>;
  abstract getById(id: string): Observable<Customer | null>;
  abstract save(input: CustomerInput): Observable<Customer>;
  abstract delete(id: string): Observable<void>;
}
