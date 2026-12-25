import { Routes } from '@angular/router';
import { accountGuard, adminGuard, guestGuard } from '../presentation/guards/auth.guard';
import { maintenancePageGuard, siteOpenGuard } from '../presentation/guards/maintenance.guard';
import { unsavedChangesGuard } from '../presentation/guards/unsaved-changes.guard';

/** The back office is for the team, not for shoppers: its code is only downloaded when someone goes there. */
function withoutPreload(children: Routes): Routes {
  return children.map((route) => ({ ...route, data: { ...route.data, preload: false } }));
}

export const routes: Routes = [
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../presentation/auth/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('../presentation/auth/forgot-password/forgot-password.component').then((m) => m.ForgotPasswordComponent),
  },
  {
    path: 'register',
    canActivate: [siteOpenGuard, guestGuard],
    loadComponent: () =>
      import('../presentation/auth/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'maintenance',
    canActivate: [maintenancePageGuard],
    loadComponent: () =>
      import('../presentation/public/maintenance/maintenance.component').then((m) => m.MaintenanceComponent),
  },
  { path: 'backoffice/login', redirectTo: 'login' },
  {
    path: 'backoffice',
    canActivate: [adminGuard],
    data: { preload: false },
    loadComponent: () =>
      import('../presentation/backoffice/layout/backoffice-layout.component').then(
        (m) => m.BackofficeLayoutComponent,
      ),
    children: withoutPreload([
      { path: '', pathMatch: 'full', redirectTo: 'dashboard' },
      {
        path: 'dashboard',
        loadComponent: () =>
          import('../presentation/backoffice/dashboard/dashboard.component').then(
            (m) => m.DashboardComponent,
          ),
      },
      {
        path: 'analytics',
        loadComponent: () =>
          import('../presentation/backoffice/analytics/analytics.component').then(
            (m) => m.AnalyticsComponent,
          ),
      },
      {
        path: 'categories',
        loadComponent: () =>
          import('../presentation/backoffice/categories/categories-list/categories-list.component').then(
            (m) => m.CategoriesListComponent,
          ),
      },
      {
        path: 'category',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/categories/category-form/category-form.component').then(
            (m) => m.CategoryFormComponent,
          ),
      },
      {
        path: 'category/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/categories/category-form/category-form.component').then(
            (m) => m.CategoryFormComponent,
          ),
      },
      {
        path: 'products',
        loadComponent: () =>
          import('../presentation/backoffice/products/products-list/products-list.component').then(
            (m) => m.ProductsListComponent,
          ),
      },
      {
        path: 'product',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/products/product-form/product-form.component').then(
            (m) => m.ProductFormComponent,
          ),
      },
      {
        path: 'product/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/products/product-form/product-form.component').then(
            (m) => m.ProductFormComponent,
          ),
      },
      {
        path: 'orders',
        loadComponent: () =>
          import('../presentation/backoffice/orders/orders-list/orders-list.component').then(
            (m) => m.OrdersListComponent,
          ),
      },
      {
        path: 'order',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/orders/order-form/order-form.component').then(
            (m) => m.OrderFormComponent,
          ),
      },
      {
        path: 'order/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/orders/order-form/order-form.component').then(
            (m) => m.OrderFormComponent,
          ),
      },
      {
        path: 'settings',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/settings/settings.component').then((m) => m.SettingsComponent),
      },
      {
        path: 'pago-movil',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/pago-movil/pago-movil-settings.component').then(
            (m) => m.PagoMovilSettingsComponent,
          ),
      },
      {
        path: 'shipping',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/shipping/shipping-settings.component').then(
            (m) => m.ShippingSettingsComponent,
          ),
      },
      {
        path: 'reviews',
        loadComponent: () =>
          import('../presentation/backoffice/reviews/reviews-list.component').then((m) => m.ReviewsListComponent),
      },
      {
        path: 'messages',
        loadComponent: () =>
          import('../presentation/backoffice/messages/messages-inbox.component').then(
            (m) => m.MessagesInboxComponent,
          ),
      },
      {
        path: 'content',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/content/content-manager.component').then(
            (m) => m.ContentManagerComponent,
          ),
      },
      {
        path: 'magazine',
        loadComponent: () =>
          import('../presentation/backoffice/magazine/magazine-list/magazine-list.component').then(
            (m) => m.MagazineListComponent,
          ),
      },
      {
        path: 'magazine/:id',
        loadComponent: () =>
          import('../presentation/backoffice/magazine/magazine-editor/magazine-editor.component').then(
            (m) => m.MagazineEditorComponent,
          ),
      },
      {
        path: 'customers',
        loadComponent: () =>
          import('../presentation/backoffice/customers/customers-list/customers-list.component').then(
            (m) => m.CustomersListComponent,
          ),
      },
      {
        path: 'customer',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/customers/customer-form/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'customer/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/customers/customer-form/customer-form.component').then(
            (m) => m.CustomerFormComponent,
          ),
      },
      {
        path: 'promoters',
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promoters-list/promoters-list.component').then(
            (m) => m.PromotersListComponent,
          ),
      },
      {
        path: 'promoter',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promoter-form/promoter-form.component').then(
            (m) => m.PromoterFormComponent,
          ),
      },
      {
        path: 'promoter/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promoter-form/promoter-form.component').then(
            (m) => m.PromoterFormComponent,
          ),
      },
      {
        path: 'promo-codes',
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promo-codes-list/promo-codes-list.component').then(
            (m) => m.PromoCodesListComponent,
          ),
      },
      {
        path: 'promo-code',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promo-code-form/promo-code-form.component').then(
            (m) => m.PromoCodeFormComponent,
          ),
      },
      {
        path: 'promo-code/:id',
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/backoffice/promotions/promo-code-form/promo-code-form.component').then(
            (m) => m.PromoCodeFormComponent,
          ),
      },
      {
        path: 'promo-redemptions',
        loadComponent: () =>
          import('../presentation/backoffice/promotions/redemptions-list/redemptions-list.component').then(
            (m) => m.RedemptionsListComponent,
          ),
      },
    ]),
  },
  {
    path: '',
    canActivate: [siteOpenGuard],
    loadComponent: () =>
      import('../presentation/public/layout/public-layout.component').then(
        (m) => m.PublicLayoutComponent,
      ),
    children: [
      {
        path: '',
        pathMatch: 'full',
        loadComponent: () =>
          import('../presentation/public/home/home.component').then((m) => m.HomeComponent),
      },
      {
        path: 'profile',
        canActivate: [accountGuard],
        canDeactivate: [unsavedChangesGuard],
        loadComponent: () =>
          import('../presentation/public/profile/profile.component').then((m) => m.ProfileComponent),
      },
      {
        path: 'wishlist',
        canActivate: [accountGuard],
        loadComponent: () =>
          import('../presentation/public/wishlist/wishlist.component').then((m) => m.WishlistComponent),
      },
      {
        path: 'product/:id',
        loadComponent: () =>
          import('../presentation/public/product-detail/product-detail.component').then((m) => m.ProductDetailComponent),
      },
      {
        path: 'terms',
        loadComponent: () => import('../presentation/public/terms/terms.component').then((m) => m.TermsComponent),
      },
      {
        path: 'orders',
        canActivate: [accountGuard],
        loadComponent: () =>
          import('../presentation/public/my-orders/my-orders.component').then((m) => m.MyOrdersComponent),
      },
      {
        path: 'orders/:id',
        canActivate: [accountGuard],
        loadComponent: () =>
          import('../presentation/public/my-order-detail/my-order-detail.component').then(
            (m) => m.MyOrderDetailComponent,
          ),
      },
      {
        path: 'referrals',
        canActivate: [accountGuard],
        loadComponent: () =>
          import('../presentation/public/referrals/referrals.component').then(
            (m) => m.ReferralsComponent,
          ),
      },
      {
        path: 'checkout',
        pathMatch: 'full',
        loadComponent: () =>
          import('../presentation/public/checkout/checkout.component').then(
            (m) => m.CheckoutComponent,
          ),
      },
      {
        path: 'checkout/binance',
        loadComponent: () =>
          import('../presentation/public/checkout-binance/checkout-binance.component').then(
            (m) => m.CheckoutBinanceComponent,
          ),
      },
      {
        path: 'checkout/confirmation/:id',
        loadComponent: () =>
          import('../presentation/public/checkout-confirmation/checkout-confirmation.component').then(
            (m) => m.CheckoutConfirmationComponent,
          ),
      },
      {
        path: 'magazine',
        loadComponent: () => import('../presentation/public/magazine/magazine.component').then((m) => m.MagazineComponent),
      },
      {
        path: 'magazine/:page',
        loadComponent: () => import('../presentation/public/magazine/magazine.component').then((m) => m.MagazineComponent),
      },
      {
        path: 'shop',
        loadComponent: () =>
          import('../presentation/public/shop/shop.component').then((m) => m.ShopComponent),
      },
    ],
  },
  { path: '**', redirectTo: '' },
];
