import { OrderStatus } from './sales.model';

export const MessageSender = {
  Customer: 'customer',
  Admin: 'admin',
  System: 'system',
} as const;
export type MessageSender = (typeof MessageSender)[keyof typeof MessageSender];

/** Which side of the conversation is looking at it: it decides what counts as "mine" and which routes are used. */
export type ChatAudience = 'customer' | 'admin';

export interface OrderMessage {
  id: string;
  orderId: string;
  sender: MessageSender;
  /** What was written. For a system message, the status the order moved to. */
  body: string;
  hasAttachment: boolean;
  createdAt: string;
  /** When the other side read it. */
  readAt: string | null;
}

export interface Conversation {
  /** False once the order is delivered or cancelled (or has no account behind it): it can only be read. */
  open: boolean;
  messages: OrderMessage[];
}

export interface MessageDraft {
  body: string;
  image: File | null;
}

export interface UnreadByOrder {
  orderId: string;
  count: number;
}

export interface InboxThread {
  orderId: string;
  orderNumber: string;
  orderStatus: OrderStatus;
  customerName: string;
  lastMessage: { sender: MessageSender; body: string; hasAttachment: boolean; createdAt: string };
  /** Messages from the customer the store has not read yet. */
  unread: number;
}

/** The API refuses bigger pictures (`MAX_UPLOAD_MB`, 5 by default); checking here saves the upload. */
export const MAX_CHAT_IMAGE_BYTES = 5 * 1024 * 1024;
export const MAX_CHAT_MESSAGE_LENGTH = 2000;
