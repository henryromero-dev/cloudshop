import { HttpContext } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { ChatAudience, Conversation, InboxThread, MessageDraft, OrderMessage, UnreadByOrder } from '../../core/model/order-chat.model';
import { Page, PageRequest } from '../../core/model/page.model';
import { OrderChatRepository } from '../../core/ports/order-chat.repository';
import { SKIP_ERROR_NOTIFICATION } from './api-base-url';
import { ApiClient } from './api-client';

@Injectable()
export class HttpOrderChatRepository extends OrderChatRepository {
  private readonly api = inject(ApiClient);

  /** Polled every few seconds: a failure is retried on the next turn, not shown each time. */
  public conversation(audience: ChatAudience, orderId: string): Observable<Conversation> {
    return this.api.get<Conversation>(this.pathOf(audience, orderId), { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });
  }

  public send(audience: ChatAudience, orderId: string, draft: MessageDraft): Observable<OrderMessage> {
    const body = new FormData();
    if (draft.body.trim()) {
      body.append('body', draft.body.trim());
    }
    if (draft.image) {
      body.append('image', draft.image, draft.image.name);
    }
    return this.api.post<OrderMessage>(this.pathOf(audience, orderId), body);
  }

  public markRead(audience: ChatAudience, orderId: string): Observable<void> {
    return this.api
      .post<unknown>(`${this.pathOf(audience, orderId)}/read`, undefined, { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) })
      .pipe(map(() => undefined));
  }

  public attachment(audience: ChatAudience, orderId: string, messageId: string): Observable<Blob> {
    return this.api.getBlob(`${this.pathOf(audience, orderId)}/${messageId}/image`);
  }

  public unreadByOrder(): Observable<UnreadByOrder[]> {
    return this.api.get<UnreadByOrder[]>('/orders/mine/unread-messages', { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) });
  }

  public unreadThreads(): Observable<number> {
    return this.api
      .get<{ threads: number }>('/admin/messages/unread', { context: new HttpContext().set(SKIP_ERROR_NOTIFICATION, true) })
      .pipe(map((unread) => unread.threads));
  }

  public inbox(request: PageRequest): Observable<Page<InboxThread>> {
    return this.api.get<Page<InboxThread>>('/admin/messages/inbox', { params: { ...request } });
  }

  private pathOf(audience: ChatAudience, orderId: string): string {
    return audience === 'admin' ? `/admin/orders/${orderId}/messages` : `/orders/${orderId}/messages`;
  }
}
