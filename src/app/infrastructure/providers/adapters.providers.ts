import { Provider } from '@angular/core';
import { AuthRepository } from '../../core/ports/auth.repository';
import { ContentRepository } from '../../core/ports/content.repository';
import { CartStoragePort } from '../../core/ports/cart-storage.port';
import { MenuPreferencesStoragePort } from '../../core/ports/menu-preferences-storage.port';
import { OrderChatRepository } from '../../core/ports/order-chat.repository';
import { CartRepository } from '../../core/ports/cart.repository';
import { CategoryRepository } from '../../core/ports/category.repository';
import { CheckoutRepository } from '../../core/ports/checkout.repository';
import { CustomerRepository } from '../../core/ports/customer.repository';
import { AnalyticsRepository } from '../../core/ports/analytics.repository';
import { DashboardRepository } from '../../core/ports/dashboard.repository';
import { MagazineRepository } from '../../core/ports/magazine.repository';
import { MediaRepository } from '../../core/ports/media.repository';
import { OrderRepository } from '../../core/ports/order.repository';
import { PaymentGateway } from '../../core/ports/payment.gateway';
import { ProductRepository } from '../../core/ports/product.repository';
import { ProfileRepository } from '../../core/ports/profile.repository';
import { ReferenceDataRepository } from '../../core/ports/reference-data.repository';
import { WishlistRepository } from '../../core/ports/wishlist.repository';
import { HttpWishlistRepository } from '../http/http-wishlist.repository';
import { SessionStoragePort } from '../../core/ports/token-storage.port';
import { SettingsRepository } from '../../core/ports/settings.repository';
import { API_BASE_URL } from '../http/api-base-url';
import { HttpAuthRepository } from '../http/http-auth.repository';
import { HttpContentRepository } from '../http/http-content.repository';
import { HttpCartRepository } from '../http/http-cart.repository';
import { HttpCategoryRepository } from '../http/http-category.repository';
import { HttpCheckoutRepository } from '../http/http-checkout.repository';
import { HttpCustomerRepository } from '../http/http-customer.repository';
import { HttpAnalyticsRepository } from '../http/http-analytics.repository';
import { HttpDashboardRepository } from '../http/http-dashboard.repository';
import { HttpMagazineRepository } from '../http/http-magazine.repository';
import { HttpMediaRepository } from '../http/http-media.repository';
import { HttpOrderRepository } from '../http/http-order.repository';
import { HttpProductRepository } from '../http/http-product.repository';
import { HttpProfileRepository } from '../http/http-profile.repository';
import { HttpReferenceDataRepository } from '../http/http-reference-data.repository';
import { HttpSettingsRepository } from '../http/http-settings.repository';
import { PaypalPaymentGateway } from '../payments/paypal.payment-gateway';
import { LocalCartStorage } from '../storage/local-cart.storage';
import { HttpOrderChatRepository } from '../http/http-order-chat.repository';
import { LocalMenuPreferencesStorage } from '../storage/local-menu-preferences.storage';
import { ReviewRepository } from '../../core/ports/review.repository';
import { HttpReviewRepository } from '../http/http-review.repository';
import { LocalSessionStorage } from '../storage/local-session.storage';

/**
 * Binds every core port to its adapter: the REST API for data, localStorage for the session, PayPal for payments.
 */
export function provideAdapters(apiUrl: string): Provider[] {
  return [
    { provide: API_BASE_URL, useValue: apiUrl },
    { provide: AuthRepository, useClass: HttpAuthRepository },
    { provide: CategoryRepository, useClass: HttpCategoryRepository },
    { provide: ProductRepository, useClass: HttpProductRepository },
    { provide: ReferenceDataRepository, useClass: HttpReferenceDataRepository },
    { provide: CustomerRepository, useClass: HttpCustomerRepository },
    { provide: OrderRepository, useClass: HttpOrderRepository },
    { provide: DashboardRepository, useClass: HttpDashboardRepository },
    { provide: AnalyticsRepository, useClass: HttpAnalyticsRepository },
    { provide: ProfileRepository, useClass: HttpProfileRepository },
    { provide: CheckoutRepository, useClass: HttpCheckoutRepository },
    { provide: MediaRepository, useClass: HttpMediaRepository },
    { provide: MagazineRepository, useClass: HttpMagazineRepository },
    { provide: PaymentGateway, useClass: PaypalPaymentGateway },
    { provide: CartRepository, useClass: HttpCartRepository },
    { provide: ContentRepository, useClass: HttpContentRepository },
    { provide: SettingsRepository, useClass: HttpSettingsRepository },
    { provide: OrderChatRepository, useClass: HttpOrderChatRepository },
    { provide: ReviewRepository, useClass: HttpReviewRepository },
    { provide: WishlistRepository, useClass: HttpWishlistRepository },
    { provide: CartStoragePort, useClass: LocalCartStorage },
    { provide: SessionStoragePort, useClass: LocalSessionStorage },
    { provide: MenuPreferencesStoragePort, useClass: LocalMenuPreferencesStorage },
  ];
}
