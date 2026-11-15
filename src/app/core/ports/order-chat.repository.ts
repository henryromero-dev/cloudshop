import { Observable } from 'rxjs';
import { ChatAudience, Conversation, InboxThread, MessageDraft, OrderMessage, UnreadByOrder } from '../model/order-chat.model';
import { Page, PageRequest } from '../model/page.model';

/** The conversation about an order, seen from the customer's side or from the store's. */
export abstract class OrderChatRepository {
  abstract conversation(audience: ChatAudience, orderId: string): Observable<Conversation>;
  abstract send(audience: ChatAudience, orderId: string, draft: MessageDraft): Observable<OrderMessage>;
  abstract markRead(audience: ChatAudience, orderId: string): Observable<void>;
  /** A private picture of the conversation. */
  abstract attachment(audience: ChatAudience, orderId: string, messageId: string): Observable<Blob>;
  /** Customer: replies from the store not read yet, per order. */
  abstract unreadByOrder(): Observable<UnreadByOrder[]>;
  /** Store: how many conversations have customer messages not read yet. */
  abstract unreadThreads(): Observable<number>;
  abstract inbox(request: PageRequest): Observable<Page<InboxThread>>;
}
