import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { Page, PageRequest } from '../../core/model/page.model';
import { Order, OrderInput, OrderSummary } from '../../core/model/sales.model';
import { OrderRepository } from '../../core/ports/order.repository';
import { ApiClient } from './api-client';
import { nullIfNotFound } from './http-error';
import { OrderDto, toOrder, toOrderBody } from './order.mapper';

@Injectable()
export class HttpOrderRepository extends OrderRepository {
  private readonly api = inject(ApiClient);

  public list(request: PageRequest): Observable<Page<OrderSummary>> {
    return this.api.get<Page<OrderSummary>>('/admin/orders', { params: { ...request } });
  }

  public getById(id: string): Observable<Order | null> {
    return this.api.get<OrderDto>(`/admin/orders/${id}`).pipe(map(toOrder), nullIfNotFound());
  }

  public downloadPdf(id: string): Observable<Blob> {
    return this.api.getBlob(`/admin/orders/${id}/pdf`);
  }

  public save(input: OrderInput): Observable<Order> {
    const body = toOrderBody(input);
    const request = input.id
      ? this.api.put<OrderDto>(`/admin/orders/${input.id}`, body)
      : this.api.post<OrderDto>('/admin/orders', body);
    return request.pipe(map(toOrder));
  }

}
