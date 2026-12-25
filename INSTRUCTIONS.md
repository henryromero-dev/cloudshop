# cloudshop (Baddies) - AI Contributor Guide

## What this project is

CloudShop is the Angular e-commerce app of the fashion brand **Baddies** (unisex streetwear: neutral concrete grays and ink black, with hot pink and electric lilac as accents). It has two areas:

- **Public storefront** (`/`, `/shop`): home, product catalog with filters, product cards, cart counter.
- **Back office** (`/backoffice/*`): login, dashboard, categories, products (with variants), orders and customers CRUD.

It was migrated from a React + Redux + Inertia project (`cloudshopx`). All data comes from the **Baddies REST API** (`cloudshop-api`, NestJS + PostgreSQL, sibling folder) through hexagonal ports; there are no mocks in the app.

Stack: Angular 22 (standalone, signals, zoneless), RxJS, `rxResource`, Angular Material (form fields, select, buttons, toggles, autocomplete, dialog, snackbar, badge, icons), `@jsverse/transloco` (i18n), Vitest.

Run it: start the API first (`cd ../cloudshop-api && npm run db:up && npm run db:setup && npm run start:dev`, listens on `http://localhost:3100/api`), then `npm start` here (`http://localhost:4200`).
The API url lives in `src/environments/` (`environment.ts` for dev, `environment.production.ts` swapped in by `ng build`, which uses the relative `/api`).
Seeded admin: `admin` / `admin123`. Customers create their own account at `/register`.

---

## Architecture — hexagonal (ports & adapters)

```
src/app/
├── core/                      # Domain. No Angular UI, no infrastructure imports.
│   ├── model/                 # Entities, value types, pure calculations (pricing.ts)
│   └── ports/                 # Abstract classes = driven ports (*.repository.ts, *.port.ts)
├── application/
│   ├── state/                 # Stores (signals) that orchestrate ports for the UI
│   └── (no use-case folder: multi-step flows live in the API)
├── infrastructure/            # Adapters implementing the ports
│   ├── http/                  # REST adapters (one per port), ApiClient, mappers, API_BASE_URL
│   ├── payments/              # PaymentGateway adapter: renders the PayPal buttons (SDK lazy-loaded)
│   ├── storage/               # SessionStoragePort adapter (localStorage)
│   └── providers/             # adapters.providers.ts — the ONLY place that binds port -> adapter
├── presentation/              # Driving side (Angular UI)
│   ├── guards/
│   ├── auth/                  # login and register (customers and admins)
│   ├── public/                # layout, navbar, footer, home, shop, product-card, cart, checkout, profile
│   ├── backoffice/            # layout, dashboard, categories, products, orders, customers
│   └── shared/                # components, directives, pipes, services, i18n, utils
└── bootstrap/                 # Composition root: app.component, app.config, app.routes, http.interceptors
```

### Dependency rules

Direction is `core` <- `application` <- `presentation`, and `infrastructure` -> `core`.

- `core/` imports nothing from the other layers.
- `application/` and `presentation/` depend on **ports** (`core/ports/*`), never on `infrastructure/`.
- Only `bootstrap/` and `infrastructure/providers/adapters.providers.ts` know the concrete adapters.
- To change how data is fetched (another API, GraphQL, a test double): write a new adapter for the port and bind it in `adapters.providers.ts`. No component changes.
- A pure helper (no Angular, no `inject()`) lives in the **lowest layer that needs it**; put a transform where its return type lives (e.g. `core/model/pricing.ts`).

### Ports

Ports are `abstract class`es (injection tokens) with no logic. Methods return `Observable`s. HTTP adapters (`infrastructure/http/http-*.repository.ts`) own every detail of the wire format: URLs, query params, and the translation between the API's shape and the front-end model (e.g. `order.mapper.ts` turns API `null`s into the optional fields the UI uses, `toProductBody` sends ids instead of nested color/size objects). Components never see `HttpClient`. A detail lookup that finds nothing returns `null` (`nullIfNotFound`), not an error.

### File organization — no loose files in a folder that has subfolders

Once a directory groups its contents into subfolders, **every file in it must live inside one of those subfolders**. Group by feature, or by artifact type (`directives/`, `pipes/`, `utils/`, `services/`). A component lives in its own folder next to its `.html` / `.scss` / `.spec.ts`. A helper used by one component stays in that component's folder; one used by several goes to `shared/utils/`.

Naming: `name.component.ts`, `name.service.ts`, `name.store.ts`, `name.pipe.ts`, `name.directive.ts`, `name.guard.ts`, `name.repository.ts` (port), `http-name.repository.ts` (adapter).

---

## Authentication, roles and profile

- Accounts are real (API). `/login` signs in with username or email; `/register` creates a customer account and signs it in. Both live in `presentation/auth/` and share `styles/auth-page.scss`. After signing in: admins go to `/backoffice/dashboard`, customers to the `returnUrl` (validated as an in-app path by `resolveReturnUrl`, so the login cannot be used as an open redirect) or `/`.
- The session (`accessToken` + `user` with `role`) is kept by `SessionStoragePort` (localStorage `baddies.session`). `authInterceptor` adds `Authorization: Bearer ...` to API requests only. When the API answers 401 to an authenticated request, `errorInterceptor` logs out and redirects to `/login?returnUrl=...`.
- Guards (`presentation/guards/auth.guard.ts`) only steer navigation; **the API is the real authority** (admin routes answer 403 to customers). `adminGuard` (back office), `accountGuard` (any signed-in user, e.g. `/profile`), `guestGuard` (login/register for anonymous visitors). Buying never requires an account.
- **Sign-up bot check.** `/register` asks the API (`GET /auth/config`) whether to show a Cloudflare Turnstile challenge. If `captchaSiteKey` is `null` nothing is drawn; otherwise `cs-turnstile` (`shared/components/turnstile`, script lazy-loaded in the browser only) renders it and the submit button stays disabled until it is solved. The token goes in `RegisterCommand.captchaToken`. A token works once, so the page resets the widget after every failed attempt. The keys live in the API's env, never in the frontend.
- The navbar shows a Material user menu when signed in (profile, back office for admins, log out) and a "Log in" button otherwise.
- `/profile` reads and saves the customer's contact and shipping details through `ProfileRepository` (`GET/PUT /profile`). The checkout reads the same profile and autofills the form for signed-in users; guests fill it in manually. Fields are shared through `cs-customer-details-form` + `createCustomerDetailsForm`.

### Errors

`errorInterceptor` shows a translated toast for failed API calls: `errors.code.<apiCode>` when the API sent a business `code` that has a translation, else a generic key by status (`errors.network`, `errors.forbidden`, `errors.server`, ...). 401 (outside login) and 404 stay silent or redirect. A request that renders its own error inline sets the `SKIP_ERROR_NOTIFICATION` context token (the checkout quote does). Components that show a loading overlay must clear it in the subscription's `error` callback.

---

## Checkout and payments

- Routes: `/checkout` and `/checkout/confirmation/:id` (public layout). The cart drawer's "Checkout" button links to `/checkout`.
- **The server decides prices.** The cart only holds `variantId` + `quantity` to the API: `CheckoutRepository.quote(items)` returns unit prices, shipping and total (`POST /checkout/quote`); the page shows exactly that. Shipping rules and the PayPal client id come from `GET /checkout/config`. Nothing about money is computed in the browser (the cart drawer's running total is only an estimate).
- Two payment methods:
  - **Contact to pay**: `placeContactOrder` creates a *pending* order and the store contacts the buyer through the chosen channel.
  - **PayPal**: `PaymentGateway` only renders the buttons (`PaypalPaymentGateway`, SDK lazy-loaded with the client id from the config). `createOrder` calls `createPaypalPayment` (the API opens the PayPal order for the quoted amount) and `onApprove` calls `capturePaypalPayment` (the API captures it, verifies the amount and creates the paid order). If the API has no PayPal credentials the config has `paypalClientId: null` and the page offers the contact method.
- The confirmation page reads the order with `CheckoutRepository.getOrder` (a signed-in customer's order is private to them).

---

## TypeScript — Rules

### Enums vs `const` objects

Prefer a `const` object plus a `type` alias for string enumerations:

```typescript
export const OrderStatus = { Pending: 'pending', Paid: 'paid' } as const;
export type OrderStatus = (typeof OrderStatus)[keyof typeof OrderStatus];
```

### Dependency injection — always `inject()`

Never use constructor injection.

### Subscription teardown

`inject(DestroyRef)` + `takeUntilDestroyed(this.destroyRef)` (from `@angular/core/rxjs-interop`). No `Subject` + `takeUntil`.

### Local component state — `signal()`

Anything read in the template that changes at runtime is a `signal()`; derived values are `computed()`; state that resets when a source changes is `linkedSignal()`. Async reads from ports use `rxResource` (`params` + `stream`).

```typescript
public readonly page = signal(1);
public readonly categories = rxResource({
  params: () => ({ page: this.page(), pageSize: this.pageSize() }),
  stream: ({ params }) => this.repository.list(params),
});
```

An `effect()` that writes to a signal it also reads causes an infinite loop — read constants or use `untracked`.

### Route params

Routes use `withComponentInputBinding()`: declare `public readonly id = input<string>();` to receive `:id`.

### The `any` type

Do not add `any`. Never add `as any` without a comment explaining why it is unavoidable.

---

## Angular — Component rules

Every component:

```typescript
@Component({
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [...],
})
```

- `OnPush` **always**, `standalone: true` **always**. Never import `CommonModule`.
- `private readonly` for everything not used in the template; `public readonly` for signals and data read in the template; methods called from the template are `public`.
- Use `input()` / `input.required()` and `output()` (camelCase, no `on` prefix).
- Selector prefix: `cs-`.
- Forms: typed reactive forms with `FormBuilder.nonNullable` bound to Material controls. Validation messages go in `<mat-error>` (shown automatically when the control is invalid and touched); use `@if (control.hasError('x'))` to pick between several errors.
- Smart vs presentational: page components (`*-list`, `*-form`) talk to ports and own state; building blocks (`product-summary-card`, `variants-list`, `variant-form`, `pagination`, `image-upload`) are fed by `input()` and speak through `output()`.

### Before creating a new component or UI primitive

Check what already exists first. Existing primitives:

| Need | Reuse |
|---|---|
| Buttons | Angular Material: `mat-flat-button` (primary), `mat-stroked-button`, `mat-icon-button`, `mat-button`. Variants via global modifiers: `tone--dark`, `tone--danger`, `tone--info`, `tone--inverse` |
| Text inputs, textareas | `<mat-form-field>` + `matInput` (+ `<mat-error>`, `matSuffix`, `matTextPrefix`) |
| Dropdowns | `<mat-select>` / `<mat-option>` (use `multiple` for multi selection) |
| Typeahead | `matInput` + `<mat-autocomplete>` |
| Switches / radios | `<mat-slide-toggle>`, `<mat-radio-group>`, `<mat-button-toggle-group>` |
| Dense fields (filters, table cells) | add class `compact-field` and `subscriptSizing="dynamic"` to the `mat-form-field` |
| Loading | `<cs-loading-overlay [visible]>` / `<mat-progress-spinner>` |
| Cart | `<cs-cart-menu>` in the navbar: `matBadge` trigger, hover preview popover (CSS `:hover`/`:focus-within`, hidden on touch) and a right-side drawer (`CartDrawerComponent` opened with `MatDialog`, panel class `cart-drawer-panel`). State lives in `CartStore` |
| Brand wordmark | `<cs-brand-logo tone size>` (never use image logos) |
| Cards / page / tables / badges | global `.panel`, `.page`, `.data-table__*`, `.badge`, `.filters`, `.form-grid` |
| Confirm dialog | `ConfirmDialogService.confirm({ titleKey, messageKey })` |
| Toasts | `NotificationService.success/error(key)` |
| Pagination | `<cs-pagination>` |
| Image picker | `<cs-image-upload>` |
| Scroll reveal | `csInView` directive (+ per-item `animation-delay`) |
| Language | `<cs-language-switcher>` / `LanguageService` |

**Use Angular Material for every control and input.** Do not build custom inputs, selects, checkboxes, toggles or buttons; never use raw `<input>`/`<select>`/`<button>` styling in place of Material. Material form fields default to `appearance="outline"` (`MAT_FORM_FIELD_DEFAULT_OPTIONS` in `app.config.ts`). Import only the Material modules a component uses.

If nothing fits, flag it to whoever requested the change before inventing a new pattern. Font sizes, margins and paddings must come from `$spacing-*` / `$font-size-*` tokens following the nearest equivalent block.

---

## HTML Templates — Rules

- Angular control flow only: `@if`, `@for (… ; track …)`, `@switch`, `@let`. Never `*ngIf` / `*ngFor`.
- Signals are always called: `items()`.
- **Do not call your own methods/functions from the template.** Allowed: signal/computed reads, event handlers (`(click)="save()"`), pipes, property access and operators. Replace would-be methods with `computed()`, `@let`, row view-models shaped in a `computed()`, or a pure pipe. (Example: `OrdersListComponent.rows` already carries `badgeClass`; `ProductCardComponent` exposes `price`, `colorOptions`, `sizeOptions` as computeds.)
- No structural HTML comments.
- Accessibility: icon-only buttons need `[attr.aria-label]`, every `matInput`/`mat-select` needs a `<mat-label>` (or `aria-label`), dynamic errors use `role="alert"`.

### Comments — JSDoc only, and only when strictly necessary

No comments by default. When one is justified (hidden constraint, non-obvious invariant, the WHY), use JSDoc `/** */`, never inline `//`. Match the surrounding file's style.

**Do not add comments to files that have none.** A file or area without comments stays without them: no JSDoc, `//` notes or section banners narrating what the code does. Name things so the code reads on its own. Adding comments to a file that had none is bad practice.

### Reuse what exists, never duplicate it

Before writing a component, helper, pipe, validator, mapper or style, search the codebase (by name, by concept and by a piece of the logic) for one that already does it, and use or extend it. Copying or re-implementing existing code is bad practice: if the existing piece almost fits, generalise it in the lowest layer that needs it (`shared/utils/`, `core/model/`, a global SCSS block) instead of forking it. Two copies of the same logic are two places to fix, and they drift apart.

---

## SCSS / BEM — Rules

- Strict BEM, one root block per component named after it: `.product-card`, `.product-card__price`, `.product-card__color--selected`. Never reference another component's block.
- Every component SCSS starts with:

  ```scss
  @use 'styles/index' as *;
  ```

  (`angular.json` sets `stylePreprocessorOptions.includePaths: ["src"]`, so no fragile `../../..` paths.)
- Design tokens live in `src/styles/_variables.scss`; mixins in `_mixins.scss` (`button-reset`, `flex-row`, `flex-column`, `empty-state`, `respond-below`). **No hardcoded hex colors** in component SCSS — use `$color-*`.
- Brand palette: primary `$color-primary` (#e6177e hot pink), `$color-ink` (#14101a), accent `$color-accent` (#c9a7ff electric lilac, use sparingly: tags, announcement bar, highlights), neutral gray-white backgrounds (`$color-bg`, `$color-bg-brand`) so the brand works for men and women alike — pink is an accent, never a page background. Headings use `$font-family-display` (Poppins, weight 700-800, often uppercase); body uses Open Sans.
- Material is themed in `src/styles.scss` (`mat.theme` with the rose palette, then `--mat-sys-*` overrides to the exact brand colors). Restyle Material through its CSS tokens (e.g. `--mat-button-filled-container-color`), never by targeting `.mat-mdc-*` internals. Token overrides live in `src/styles/blocks/_material.scss` (`tone--*`, `compact-field`).
- Global shared blocks (`panel`, `page`, `form-grid`, `data-table`, `badge`, `filters`) live in `src/styles/blocks/_layout.scss`; Material helpers (`tone`, `compact-field`, `full-width`, `notification-panel`) in `_material.scss`. These are the only global classes.
- No raw element selectors inside a BEM block; max two levels of nesting; descendant selectors between elements only for state contexts (hover reveal, selected).
- Components with no custom styles omit `styleUrl`.

---

## Transloco (i18n)

Supported languages: `en` (default/fallback), `es`, `pt`, `fr`. Files: `public/assets/i18n/{lang}.json`. Setup: `presentation/shared/i18n/transloco.providers.ts` (HTTP loader). `LanguageService` switches and persists the language.

- Templates: import `TranslocoPipe` and use `{{ 'key' | transloco }}` or `[attr.aria-label]="'key' | transloco"`. Never hardcode user-visible strings.
- Services/stores: `TranslocoService.translate()` (see `NotificationService`).
- Keys are hierarchical: `common.*`, `errors.*`, `validation.*`, `languages.*`, `public.{navbar,home,shop,product,footer}.*`, `backoffice.{login,menu,dashboard,categories,category,products,product,variant,orders,order,order_status,customers,customer}.*`. Never add flat keys.
- Dates and money use `LocalizedDatePipe` / `LocalizedCurrencyPipe` with `LanguageService.active()` so formats follow the language.
- Adding a string: add the key to **all four** JSON files, then use it. Do not use `preloadLangs` (removed in Transloco v7+).

---

## Icons

Material Icons via the `material-icons` npm package (font loaded from `angular.json` styles). Use `<mat-icon>name</mat-icon>` with `MatIconModule` imported. The brand mark is the text-based `cs-brand-logo`; the favicon is `public/favicon.svg`.

---

## Server-side rendering (SSR)

The app is rendered on the server (`@angular/ssr`, Express in `src/server.ts`) so search engines and first paint get real HTML, including the store's edited texts.

- **What is server-rendered** is decided in `app/app.routes.server.ts`: home, shop and unknown paths. Login, register, profile, checkout and the whole back office are `RenderMode.Client` (they depend on who is signed in).
- **One address for everything.** The browser and the server both call the API at `/api`. `src/server.ts` forwards `/api` to the Nest backend (`API_URL`, default `http://localhost:3100`), so the answers fetched while drawing a page are reused by the browser (HTTP transfer cache from `provideClientHydration`) instead of being requested twice. In `ng serve` the same job is done by `proxy.conf.json`.
- **Environment variables of the server**: `PORT` (4000), `API_URL`, `ALLOWED_HOSTS` (comma-separated hosts it answers for; Angular refuses any other `Host` header; set your domain in production).
- `npm run build` then `node dist/cloudshop/server/server.mjs`.
- **Rules for code that runs on the server too** (everything outside the client-only routes):
  - Never touch `window`, `document`, `localStorage`, `navigator` or `IntersectionObserver` directly in a constructor or template. Use a guarded adapter (see `LocalSessionStorage`, `LocalCartStorage`) or run it in `afterNextRender`.
  - **The first browser render must equal the server's.** State that only exists in the browser (the signed-in user, the cart, the saved language) is read in `afterNextRender`; until then the server's version (anonymous, empty bag, default language) is drawn. See `NavbarComponent` (`alive`), `CartStore` and `AppComponent`.
  - User feedback (`NotificationService`) does nothing on the server.

---

## Binance Pay

Offered at the checkout only when `CheckoutConfig.binanceEnabled` is true. `payWithBinance()` asks the API for a payment and sends the browser to Binance (`checkoutUrl`); the bag is kept. Binance returns to `/checkout/binance?ref=...` (`CheckoutBinanceComponent`, client-rendered), which asks the server to confirm every 3 seconds (10 times) and only then empties the bag and shows the confirmation. Landing there proves nothing: the server decides.

---

## Site texts (content manager)

The back office page *Content → Site texts* (`/backoffice/content`) lets the store change the free-shipping bar of the header and the words of the home page (including the animated word), per language, without touching the design.

- Texts are **Transloco keys**: `ContentTranslations` (`presentation/shared/i18n`) lays the customized text of each language over the shipped translation, so every `| transloco` keeps working and nothing in the templates changes. The shipped text is remembered to show it in the editor and to restore it.
- `ContentStore` (state) reads the customizations from `GET /api/content` in the app initializer (before the first render, also on the server) and saves them with `PUT /api/admin/content`; a blank text restores the default. If the API cannot be read the shop shows its shipped texts.
- **Editable keys** are listed in `core/model/content.model.ts` (`CONTENT_SECTIONS`) and must match the API's `CONTENT_KEYS`. To make another text editable: add the key to both lists, a label under `backoffice.content.fields` (key with `.` replaced by `_`) in the four language files, and use it in the template with `| transloco`.
- Texts are plain text; never render them with `innerHTML`.

---

## Cart

`CartStore` is the single bag. Guests: kept in `localStorage` (`CartStoragePort`). Signed-in customers: saved on the server (`CartRepository`, debounced). Signing in or registering moves the guest bag into the account (kept on the device until the server confirms it); signing out empties the screen. The saved bag is never overwritten before it has been read. `refresh()` reprices the bag against the catalog (also used when the checkout opens) and raises `adjustments` when lines had to be removed or trimmed, which the public layout turns into a message.

Currency is always USD (`LocalizedCurrencyPipe`); it is not configurable.

---

## Reading resources safely

`resource.value()` **throws** once a request failed. Use `safeResource()` (`application/safe-resource.ts`) instead of `rxResource()`: a failed request leaves the value `undefined` (the HTTP error interceptor already tells the user). Use plain `rxResource` only when the error itself is shown inline (the checkout quote) and always read it through `hasValue()`.

---

## Testing

Vitest through `ng test`. Specs sit next to the file they test (`*.spec.ts`). Prefer testing core calculations, stores, HTTP adapters (with `HttpTestingController`: URL, params, body mapping, error mapping) and interceptors.

```
npm start         # dev server
npm run build     # production build
npm test          # unit tests
```

---

## Forbidden patterns

| Forbidden | Use instead |
|---|---|
| Constructor injection | `inject()` |
| `new Subject()` + `takeUntil` | `DestroyRef` + `takeUntilDestroyed()` |
| `CommonModule`, `*ngIf` / `*ngFor` | built-in control flow |
| Plain mutable properties bound in templates | `signal()` / `computed()` |
| Calling own methods from templates | `computed()` / `@let` / pipes |
| `application/` or `presentation/` importing `infrastructure/` | depend on `core/ports` |
| `core/` importing from other layers | move the dependency into `core/` |
| Real HTTP calls / backend URLs in components or stores | add an adapter behind a port |
| `rxResource()` read with `.value()` (throws on error) | `safeResource()` |
| `window` / `document` / `localStorage` / `navigator` in code that also runs on the server | guarded adapter or `afterNextRender` |
| Rendering store-edited texts with `innerHTML` | interpolation / `\| transloco` |
| Delete buttons for orders | orders are cancelled, never deleted |
| Custom/raw inputs, selects, checkboxes, toggles, buttons | Angular Material controls |
| Raw element selectors inside BEM blocks | explicit BEM classes |
| Cross-component class references in SCSS | never cross block boundaries |
| Hardcoded hex colors in component SCSS | `$color-*` tokens |
| Hardcoded user-visible strings | Transloco keys in all four languages |
| `console.log` in production code | nothing, or a proper error handler |
| Inline `//` comments | JSDoc, only when necessary |
| Comments added to a file that has none | let the code read on its own; only the WHY, only when needed |
| Copying or re-writing code that already exists | find it, reuse it or extend it in the lowest shared layer |
| `as any` without justification | document why it is unavoidable |
| Loose files beside subfolders | put them in a concern/type subfolder |

---

## PR checklist

- [ ] New components have `OnPush` and `standalone: true`
- [ ] New files live in a subfolder, not loose beside existing subfolders
- [ ] Layer rules respected (no `infrastructure` imports outside providers/bootstrap)
- [ ] New data access goes through a port + HTTP adapter + `adapters.providers.ts`; the API contract is checked against `cloudshop-api`
- [ ] No `CommonModule`, no `*ngIf` / `*ngFor`
- [ ] Runtime template state uses `signal()` / `computed()`
- [ ] No self-written methods called from the template
- [ ] Subscriptions use `takeUntilDestroyed(this.destroyRef)`
- [ ] Controls and inputs are Angular Material; SCSS follows strict BEM with the component block name and design tokens
- [ ] User-visible strings use `| transloco`; keys added to `en`, `es`, `pt`, `fr`
- [ ] Specs added or updated; `npm test` and `npm run build` pass
- [ ] No `console.log`, no unused imports
- [ ] No comments added to files that had none; nothing duplicated that already existed (searched before writing)

## Settings (store-wide parameters)

The back office page *Settings → Notifications* (`/backoffice/settings`) edits the store-wide parameters through `SettingsRepository` (`GET/PUT /api/admin/settings`). Today there is one: `orderNotificationEmail` (where the owner is told about each purchase; blank = none). The API keeps them in the `site_settings` key/value table. To add a parameter: a key and a field in the API's `modules/settings/domain/settings.ts` and `SettingsService`, the same field in `core/model/settings.model.ts`, the form control in `SettingsComponent`, and its labels under `backoffice.settings` in the four language files.

## Shipping address (Venezuela only)

The store ships within Venezuela, so the address form (`cs-customer-details-form`, shared by the checkout and the profile) asks for a **state** (dropdown with the 24 federal entities, static list in `core/model/venezuela.model.ts`), a **city** (free text) and a postal code. The country is not asked: the form control always holds `STORE_COUNTRY` (`VE`), and `toDetailsFormValue` forces it when saved details fill the form (profiles from before may carry another country). The API validates the state against its own copy of the list (`common/domain/venezuela.ts`); keep both lists in sync. Records from before the field existed have `state: ''`, so screens print the state only when present.

## Footer social links

The footer's *Follow us* section is edited in the back office, at the bottom of *Content → Site texts* (`/backoffice/content`). The addresses do not depend on the language, so they are not in the per-language texts: they are stored by the API as store-wide parameters (`site_settings`, keys `social.<network>`) and read by `ContentStore` together with the texts (`GET /api/content/social`, public, in the app initializer). The footer (`visibleSocialLinks` in `core/model/content.model.ts`) draws only the networks that have an address, and leaves the whole section out when none does. The list of networks (`SOCIAL_NETWORKS`) must match the API's.

## Terms and conditions

`/terms` (`TermsComponent`) shows the terms of sale; the text is in the four language files under `public.terms` (one entry per clause in `sections`, drawn in the order of `SECTIONS` in the component). It is a generic template for a clothing store: the 7-day return window and the other business rules must be reviewed by the owner and a lawyer. It is linked from the footer, and **accepting it is required** to register (`acceptTerms` in the register form, not sent to the API) and to pay at the checkout (`CheckoutComponent.validate()`, so PayPal, Binance Pay and "contact to pay" are all blocked). The acceptance is only checked in the browser: the API neither requires nor records it.

## Product page

Clicking a product card (anywhere except its color, size and cart controls) opens `/product/:id` (`ProductDetailComponent`): picture of the selected variant, brand, name, price with discount, description, color and size pickers, availability, "add to cart", SKU and the categories (links to the shop filtered by one). It reads the **public** product through `ProductRepository.getPublishedById` (`GET /api/products/:id`: published products only, active variants only; a missing or unpublished one shows "not found"). It is drawn on the server like the shop.

- The card makes the whole surface clickable with a link on the product name that stretches over the card (`::after` with `position: absolute; inset: 0`); the controls sit above it with a higher `z-index` and the wrappers around them let clicks through (`pointer-events: none`). It stays a real link: keyboard, middle click and "open in new tab" work.
- The card opens the page on the variant it had selected: `/product/:id?variant=<variantId>` (bound to the `variant` input by `withComponentInputBinding`). An unknown variant falls back to the first one.
- Color/size picking is one piece of logic shared by the card and the page: `createVariantSelection` in `presentation/shared/utils/variant-selection.ts`.

## Under construction mode

A checkbox at the top of *Content → Site texts* (`/backoffice/content`) closes the storefront for visitors. The flag lives in the API (`site_settings`, key `site.maintenance`; `GET /api/content/maintenance` public, `PUT /api/admin/content/maintenance` admin) and `ContentStore` reads it in the app initializer with the texts, so it is known before any route is activated (also on the server). A failed read leaves the site **open**.

- `siteOpenGuard` (`presentation/guards/maintenance.guard.ts`) protects the public layout (home, shop, product, cart, checkout, profile, orders, terms) and `/register`. A visitor is redirected to `/maintenance?returnUrl=<page>`; an admin gets in. `/login` and `/backoffice` are never closed, so an admin can always sign in.
- The session lives in the browser, so **the server cannot tell an admin from a visitor**. Angular SSR answers a guard redirect with a real `302` (it compares the requested url with the final one), so every first request of a visit is redirected to `/maintenance`; there `MaintenanceComponent` sends an admin on to `returnUrl` (in-app paths only) once the page is alive. Visitors and crawlers never receive the shop's HTML. The notice page is `noindex`.
- While the mode is on, an admin sees a black strip above the shop reminding them (`showMaintenanceNotice`, drawn only in the browser like the navbar's user menu).
- The API refuses to **start** a purchase while the mode is on (`503 store_closed`, translated as `errors.code.store_closed`), so a page loaded before the mode was turned on cannot buy either. Everything else keeps working (catalog, quote, reading an order, payments already underway, the back office); see the API guide for the details.

## Shipping by weight

*Settings → Shipping* (`/backoffice/shipping`, `ShippingSettingsComponent`) edits the rates by weight and the free-shipping minimum through `SettingsRepository` (`GET/PUT /api/admin/settings/shipping`). A product says whether it ships free (`freeShipping`, a checkbox in the product form); one that does not must have a weight above 0, a rule the form enforces and the API does not. The cost is always computed by the API; the checkout only shows the quote and, while `freeShippingThreshold` is not `null`, how much is left to reach it. The header's free-shipping text is a site text and does not follow this setting by itself.

## Promo codes, promoters and referral links

- **Checkout & `?ref=` capture**: `PublicLayoutComponent` captures `?ref=<CODE>` into `ReferralStore` (backed by `LocalReferralStorage` after hydration so SSR matches the first browser paint). `CheckoutComponent` auto-applies a captured code or lets shoppers enter one manually, calling `CheckoutRepository.quote(items, promoCode)` without clearing the valid cart summary if a typed code fails validation. Free shipping progress is evaluated against `itemTotal - promoDiscount`. When a 100% discount brings `total` to `$0`, external payment methods (PayPal, Binance, Pago Móvil) are hidden and checkout falls back to *Contact to pay*.
- **Promoter portal (`/referrals`)**: client-rendered (`accountGuard`). `ReferralStore` checks `GET /api/referrals/status` quietly on sign-in (`SKIP_ERROR_NOTIFICATION`), showing *My referrals* in the navbar user menu only when `isPromoter` is true. Promoters see KPIs, copyable codes and `?ref=` links, their privacy-safe earnings history (no buyer PII), and payouts received.
- **Back office (*Promotions* group)**:
  - *Promoters* (`/backoffice/promoters`, `/backoffice/promoter/:id`): CRUD, optional linked user account (`userLogin`), preferred payout method/details, and the shared `<cs-promoter-settlement>` component to register batch payouts.
  - *Promo codes* (`/backoffice/promo-codes`, `/backoffice/promo-code/:id`): CRUD with automatic code generation (`generatePromoCode`), promoter default-rate auto-fill, date-only validity (`00:00:00` to `23:59:59.999`), live natural-language summary, copy code/link buttons, and clickable usage counts leading to filtered redemptions.
  - *Commissions* (`/backoffice/promo-redemptions`): filterable by promoter, code (`?promoCodeId=`), and status; includes a settlement modal (`PromoterSettlementDialogComponent`) directly from the Actions column, manual approve/cancel, and the payout history table.
- **Referral click analytics**: `PageViewTracker` forwards valid `?ref=` codes in `POST /api/analytics/hit`, and `/backoffice/analytics` shows clicks, unique visitors, conversions, and conversion rate per code.
