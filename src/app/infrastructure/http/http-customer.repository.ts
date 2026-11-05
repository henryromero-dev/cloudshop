import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { Page, PageRequest } from '../../core/model/page.model';
import { Customer, CustomerInput } from '../../core/model/sales.model';
import { CustomerRepository } from '../../core/ports/customer.repository';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';

@Injectable()
export class HttpCustomerRepository extends CustomerRepository {
  private readonly api = inject(ApiClient);

  public list(request: PageRequest): Observable<Page<Customer>> {
    return this.api.get<Page<Customer>>('/admin/customers', { params: { ...request } });
  }

  public listAll(): Observable<Customer[]> {
    return this.api.get<Customer[]>('/admin/customers/all');
  }

  public getById(id: string): Observable<Customer | null> {
    return this.api.get<Customer>(`/admin/customers/${id}`).pipe(nullIfNotFound());
  }

  public save(input: CustomerInput): Observable<Customer> {
    const { id, ...body } = input;
    return id
      ? this.api.put<Customer>(`/admin/customers/${id}`, body)
      : this.api.post<Customer>('/admin/customers', body);
  }

  public delete(id: string): Observable<void> {
    return this.api.delete(`/admin/customers/${id}`);
  }
}
