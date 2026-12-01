<div align="center">

# TitanTech

**A single-vendor computers & electronics store for Bangladesh — Django REST API, React SPA storefront, role-gated admin, and a PC Builder that actually checks whether the parts fit.**

[![Django](https://img.shields.io/badge/Django-5.2-092E20?logo=django&logoColor=white)](https://www.djangoproject.com/)
[![DRF](https://img.shields.io/badge/DRF-3.16-A30000)](https://www.django-rest-framework.org/)
[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)](https://vite.dev/)
[![Tailwind](https://img.shields.io/badge/Tailwind-v4-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![MySQL](https://img.shields.io/badge/MySQL-8%2B-4479A1?logo=mysql&logoColor=white)](https://www.mysql.com/)
[![Tests](https://img.shields.io/badge/tests-1%2C358%20backend%20%2B%20105%20e2e-brightgreen)](#testing)
[![a11y](https://img.shields.io/badge/axe-0%20violations-brightgreen)](#accessibility--performance)

----------

#### Visit LiveLink: https://titan-tech-mu.vercel.app/ 

-----

<img src="docs/screenshots/01-home.png" alt="TitanTech storefront home page" width="100%">

</div>

---

## What this is

A production-shaped e-commerce application built to a written PRD, not a tutorial clone. One vendor, one currency (BDT ৳), one country's delivery model — and the parts that are usually hand-waved (stock locking, server-computed totals, payment validation, order state machines, audit logs) are the parts that got the most attention.

The storefront and the admin dashboard are **route groups in the same React build** — the admin is code-split out of the shopper bundle, and gated server-side by permission classes. Hiding a button in React is never the access-control mechanism here.

**Highlights**

- **Compatibility-checked PC Builder** — pick a CPU and the motherboard list narrows to boards that physically fit. Socket, memory generation, form factor and power draw are checked as you go, with `error` / `warning` / `info` findings kept distinct.
- **Money is never trusted from the client.** Totals are recomputed server-side at cart view, at checkout quote, and again at placement.
- **Stock moves only on order confirmation**, inside a transaction with `SELECT … FOR UPDATE`, backed by a DB-level `CHECK (stock >= 0)`. Every movement writes an append-only `InventoryLog` row.
- **Payment is proved server-side.** The browser redirect is UI only; the IPN handler re-validates against SSLCommerz's API, checks the paid amount against the stored total, and is idempotent.
- **Real, correctly-attributed product imagery** pulled from openly-licensed Wikipedia/Wikimedia sources, with licence and author stored per image and rendered in the gallery.

---

## Screenshots

<table>
<tr>
<td width="50%"><img src="docs/screenshots/02-catalogue.png" alt="Category page with faceted filters"><br><sub><b>Catalogue</b> — facets, in-category search, grid/list toggle, sort. Facet counts come from the same filtered queryset the results do.</sub></td>
<td width="50%"><img src="docs/screenshots/03-product.png" alt="Product detail page"><br><sub><b>Product detail</b> — variant matrix with per-option pricing, model number, SKU, warranty, grouped spec table, and image attribution.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/04-pc-builder.png" alt="PC Builder narrowing motherboards to the selected socket"><br><sub><b>PC Builder</b> — an AM4 CPU is in the build, so 6 motherboards became 2. Estimated draw 180 W, suggested PSU 350 W, still-needed slots listed.</sub></td>
<td width="50%"><img src="docs/screenshots/05-cart.png" alt="Cart page"><br><sub><b>Cart</b> — guest cart persists locally and merges into the account on login. Delivery deliberately stays "calculated at checkout".</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/06-checkout.png" alt="Checkout page"><br><sub><b>Checkout</b> — division → district → upazila addressing, coupon apply, COD or online. Totals shown are the server's, not the browser's.</sub></td>
<td width="50%"><img src="docs/screenshots/09-mobile.png" alt="Mobile catalogue at 390px"><br><sub><b>Mobile</b> — mobile-first, usable one-handed at 360px, no horizontal overflow at 360/390/768/1024/1280px.</sub></td>
</tr>
<tr>
<td width="50%"><img src="docs/screenshots/07-admin-dashboard.png" alt="Admin overview dashboard"><br><sub><b>Admin overview</b> — revenue and order counts over 7/30/90 days, "needs action" queues, low-stock count. Revenue counts confirmed→delivered only.</sub></td>
<td width="50%"><img src="docs/screenshots/08-admin-orders.png" alt="Admin orders list"><br><sub><b>Admin orders</b> — filter by status, payment method and date; status changes go through the order service, never a raw field write.</sub></td>
</tr>
</table>

---

## Architecture

```mermaid
flowchart TD
    B["Browser — mobile-first"] --> N["Nginx — TLS, static, reverse proxy"]
    N --> R["React SPA (Vite build)<br/>storefront + admin route groups"]
    N --> D["Django + DRF (Gunicorn)"]
    D --> M[("MySQL 8 — InnoDB, utf8mb4")]
    D --> S["Media — local dev / S3 in prod"]
    D --> E["SMTP — transactional email"]
    SSL["SSLCommerz"] -- "IPN, server-to-server" --> D
    B -- "redirect" --> SSL
```

**The load-bearing rule: `models → services → serializers → views`.**

All business logic — order placement, stock movement, coupon validation, payment confirmation, compatibility checks — lives in `services/`. Never in a view, never in a serializer. The storefront API and the admin API call the *same* service functions, so the rules cannot drift between the two surfaces.

```
backend/
  config/            settings/{base,dev,prod}.py · api_urls.py · exceptions.py · pagination.py
  apps/
    common/          MoneyField, TimeStampedModel, permission classes
    accounts/        JWT auth, addresses
    catalog/         products, variants, specs, facets, search, admin CRUD
    cart/            guest + account carts, merge on login
    orders/          quote, placement, cancel, status machine, notifications
    payments/        SSLCommerz session, IPN validation, callbacks
    promotions/      coupons, redemption logging
    reviews/         moderated reviews, wishlist
    shipping/        zones and rates
    builds/          PC Builder compatibility engine, saved builds
    dashboard/       admin metrics, customers, store settings
frontend/
  src/
    lib/api.js       axios; access token in memory, refresh via HttpOnly cookie
    stores/          Zustand — auth (not persisted), cart + compare (persisted)
    features/        catalog · cart · orders · auth · account · compare
    routes/          router + guards; admin group lazy-loaded
    admin/           admin route group — code-split out of the shopper bundle
```

---

## Domain rules that are easy to get wrong

These come straight from the PRD and are enforced server-side, with tests:

| Rule | Why it matters |
|---|---|
| Price and stock live on `ProductVariant`, never on `Product` | Every product has ≥1 variant, so no logic ever branches on "does this have options" |
| Cart-add never reserves stock | Stock decrements only on COD placement or a validated online payment |
| Oversell prevention via `SELECT … FOR UPDATE` + `CHECK (stock >= 0)` | Two concurrent buyers of the last unit — one wins, one gets a clean 422 |
| Order data is **snapshotted**, not FK'd | Name, variant label, SKU, unit price, shipping address and tax rate are copied at purchase time; later catalogue edits never rewrite history |
| Strict order state machine | `pending → confirmed → packed → shipped → delivered`, with `cancelled`/`refunded` terminal. Anything else is a 422 and is *not* logged as a transition |
| Every status change writes an `OrderStatusLog` row | Actor, from, to, timestamp — append-only |
| Every stock movement writes an `InventoryLog` row | Summing deltas reconciles to current stock |
| Another customer's order returns **404, not 403** | 403 confirms the record exists |
| Reviews require a `delivered` order containing that product | Enforced in the service; only `approved` reviews feed `rating_avg` |
| One coupon per order, revalidated at every recalculation | Redemption is per-user logged and released if the order is cancelled pre-shipment |
| Idempotency key on order placement | Double-submit or retry cannot create a second order |
| Money is `DECIMAL(12,2)`, serialized as **strings** | No floats anywhere near a price |

---

## Getting started

### Prerequisites

- Python 3.12+ · Node 20+ · MySQL 8+ (this project's dev DB listens on **3307**)

### 1. Database

```bash
# edit the password placeholder first, then:
mysql -h 127.0.0.1 -P 3307 -u root -p < backend/scripts/create_database.sql
```

### 2. Backend

```bash
cd backend
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements/dev.txt   # requirements/ is a directory

cp .env.example .env        # set DJANGO_SECRET_KEY and DATABASE_URL
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo       # admin + customer + store settings
.venv/bin/python manage.py seed_catalog    # 117 products, offline, ~17s
.venv/bin/python manage.py fetch_media     # optional: real licensed imagery (network)
.venv/bin/python manage.py runserver 127.0.0.1:8000
```

> On Windows the same commands use `.venv\Scripts\python.exe`.

### 3. Frontend

```bash
cd frontend
npm install
npm run dev        # http://localhost:5173 — proxies /api and /media to :8000
```

### Seeded logins

| Role | Email | Password |
|---|---|---|
| Admin | `admin@example.com` | `ChangeMe!2026` |
| Customer | `shopper@example.com` | `Str0ngPass!2026` |

`seed_demo` leaves an existing user's password alone — force it with `--admin-password 'ChangeMe!2026'`.

---

## Commands

**Backend** (from `backend/`)

```bash
.venv/bin/python manage.py runserver          # dev server on :8000
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_demo          # idempotent users + store settings
.venv/bin/python manage.py seed_catalog       # deterministic 117-product catalogue
.venv/bin/python manage.py seed_catalog --no-images
.venv/bin/python manage.py fetch_media        # Wikipedia/Wikimedia imagery + licences
.venv/bin/python manage.py fetch_media --brands
.venv/bin/python manage.py send_low_stock_digest   # cron-invoked, no job queue in v1
.venv/bin/python manage.py check
.venv/bin/python -m pytest                    # whole suite
.venv/bin/python -m pytest -m "not slow"      # skip real-thread lock contention tests
.venv/bin/python -m pytest apps/orders        # one app
```

**Frontend** (from `frontend/`)

```bash
npm run dev        # Vite on :5173
npm run build      # production build; verifies the admin chunk still splits
npm run preview
npm run lint       # oxlint
npm run e2e        # Playwright
npm run e2e:ui
```

---

## API

Versioned from day one at `/api/v1/`. Admin endpoints live under `/api/v1/admin/`, gated by `IsAdminOrStaff` plus per-view role checks.

| Area | Endpoints |
|---|---|
| **Auth** | `register` · `login` · `refresh` · `logout` · `verify-email` · `password-reset` (+`/confirm`) · `change-password` · `me` |
| **Catalogue** | `categories/` · `brands/` · `products/` · `products/{slug}/` · `/related/` · `/bought-together/` · `products/compare/` · `search/suggest/` |
| **Cart** | `cart/` · `cart/items/` · `cart/items/{id}` · `cart/merge/` |
| **Checkout & orders** | `checkout/quote/` · `orders/` · `orders/{ref}/` · `orders/{ref}/cancel/` |
| **Payments** | `payments/initiate/` · `payments/ipn/` · `payments/callback/{result}/` |
| **Reviews & wishlist** | `products/{slug}/reviews/` · `reviews/{id}` · `wishlist/` · `wishlist/{product_id}` |
| **PC Builder** | `pc-builder/slots/` · `pc-builder/components/` · `pc-builder/validate/` · `builds/` · `builds/{token}/` |
| **Shipping** | `shipping/zones/` |
| **Admin** | `admin/dashboard/` · `admin/orders/…/status/` · `…/shipment/` · `admin/products/` · `admin/variants/` · `admin/categories/` · `admin/brands/` · `admin/inventory/` (+`/adjust/`, `/{variant}/logs/`) · `admin/coupons/` · `admin/reviews/…/moderate/` · `admin/customers/` · `admin/settings/` |

Errors use one envelope, produced by the DRF exception handler from `DomainError` — views never build it themselves:

```json
{ "error": { "code": "insufficient_stock", "message": "Only 2 left in stock.", "field": "quantity" } }
```

Frozen request/response contracts live in [`docs/`](docs/):
[catalogue](docs/api-contract-catalogue.md) ·
[cart, checkout & orders](docs/api-contract-cart-checkout-orders.md) ·
[admin catalogue](docs/api-contract-admin-catalogue.md) ·
[PC Builder](docs/api-contract-pc-builder.md)

---

## Testing

| Suite | Result | Command |
|---|---|---|
| Backend (pytest + pytest-django) | **1,358 passed**, 7 slow deselected · 2m50s | `.venv/bin/python -m pytest -m "not slow"` |
| End-to-end (Playwright, mobile-chromium) | **105 passed** | `npm run e2e` |
| Accessibility (axe-core, wcag2a/2aa/21a/21aa) | **0 violations** at 1280px and 360px | `npx playwright test e2e/a11y.spec.js` |

<sub>Backend figures verified 2026-08-23 on macOS / MySQL 9.5 / Django 5.2.6.</sub>

E2E covers browse, guest checkout, signed-in checkout, cart merge on login, and the admin surface — fulfilment, catalogue CRUD, inventory, overview, review moderation and role gating.

Seven backend tests are marked `slow`: they spawn real threads against real row locks to prove the oversell guard. They run by default; deselect with `-m "not slow"`.

> One shared test database. The `ecom` grant covers `ecom.*` and `test_ecom.*` only, so parallel pytest processes contend over the same schema. Deadlocks or "table doesn't exist" mid-run are contention, not defects — re-run with `--create-db` when nothing else is running before believing them.

## Accessibility & performance

- Mobile-first; fully usable one-handed at **360px**. Zero horizontal overflow at 360/390/768/1024/1280px.
- WCAG 2.1 AA contrast, keyboard-operable, visible focus rings. Text uses `--s-primary-dark` (#d51e0b) rather than the brand `--s-primary` (#ef4a23), which fails AA on white.
- Budgets: product list p95 **&lt; 500ms**, product detail p95 **&lt; 400ms**.
- Measured at 5,000 products / 10,000 variants on MySQL 9.5, whole endpoint including facets: `price_asc` p95 **144ms**, `best_selling` **164ms**, `newest` **133ms**, deep page 150 **175ms**.
- The win came from paginating bare ids and hydrating only the surviving page — MySQL evaluates a SELECT-list subquery once per row *reaching the sort*, not once per row surviving the `LIMIT`.

## Security

- Refresh tokens in `HttpOnly` / `Secure` / `SameSite=Lax` cookies; access token **in memory only**. Neither in `localStorage`.
- **No card data ever touches this application** — SSLCommerz hosted checkout keeps PCI scope minimal.
- Object-level authorization on every owned resource; cross-customer reads return 404.
- `DEBUG=False` and strict `ALLOWED_HOSTS` in production; every secret comes from the environment. `.env` is gitignored and contains the only copy of the DB password.

---

## Deliberate non-goals

No marketplace or multi-vendor. No POS or accounting. No warehouse bin tracking. No native app. No returns/RMA workflow. No loyalty or referrals. No live chat. No multi-currency or multi-language (English only in v1; Bengali is v2). No recommendation engine beyond same-category related products. No courier API — tracking numbers are entered manually. No gift cards, no abandoned-cart emails, no gateway-initiated refunds (refunds are admin-recorded).

**No Celery/Redis/job queue in v1**, on purpose. The low-stock digest is a cron-invoked management command and email sends inline.

---

## Documentation

| Document | What's in it |
|---|---|
| [`docs/PRD.html`](docs/PRD.html) | Full requirements. Acceptance criteria live here, not in code comments |
| [`docs/HANDOFF.md`](docs/HANDOFF.md) | Build state, decisions taken, traps already walked into, open issues |
| [`docs/design-system.md`](docs/design-system.md) | Reference palette, spacing scale, component specs, accessibility fixes |
| [`CLAUDE.md`](CLAUDE.md) | Conventions, locked decisions, domain invariants |

---

<div align="center">
<sub>Built to a written PRD on a 6-week MVP timeline.</sub>
</div>
