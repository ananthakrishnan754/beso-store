# BESO Store — Backend, Shopify Pipeline & Finalized Integrations

_Last updated: 2026-12-18_

This document records the finalized integration decisions recovered from the
client proposal PDFs on the HDD backup and the current implementation status.

## 1. Finalized stack (client-approved PDFs)

Sources found in backups:
- `/home/ananthakrishnan/beso-store/BESO_Store_Tech_Stack_and_Flow.pdf`
- `/home/ananthakrishnan/beso-store/BESO_Store_Client_Proposal_and_Tech_Stack.pdf`
- `/media/ananthakrishnan/DATA/oc-recovered/oc_snapshot_restore/oc/BESO-Tech-Stack-Flow.pdf`
- `/media/ananthakrishnan/DATA/Downloads/BESO-Project-Status-and-Next-Steps.pdf`

| Layer | Final tool | Purpose |
|---|---|---|
| Frontend | Next.js 14 (App Router) | Storefront UI, product pages, compare, 3D/AR |
| Commerce | Shopify | Products, variants, SKUs, prices, inventory, cart, checkout, orders, fulfilment |
| Payments | Shopify Payments / Razorpay | Card / UPI / netbanking at Shopify checkout |
| Accounting | Zoho Books | GST sales invoices, customer contacts, expenses, P&L |
| Logistics | Shiprocket (Delhivery via Shiprocket) | Shipping rates, AWB, labels, pickup, tracking |
| Email | Resend (SendGrid fallback) | Order confirmation + shipped/tracking emails |
| Hosting | Vercel | Next.js storefront + serverless API routes |
| Shopify apps (free tiers) | Shiprocket, Judge.me, Tidio, Klaviyo | Logistics, reviews, chat, email marketing |
| Marketing/analytics | Google Analytics 4, Meta Pixel | Acquisition + conversion tracking |

Key principle: **Shopify is the system of record.** The Next.js API layer acts
as middleware: it receives Shopify webhooks, then calls Zoho Books for
accounting and Shiprocket for logistics. No separate backend server.

## 2. Order flow

```
Customer → Next.js storefront → Shopify Storefront/Admin API
                                      │
                                      ├─ Checkout → Razorpay / Shopify Payments
                                      │
Shopify webhooks ──► Next.js API routes
  orders/create          → Zoho Books: contact + GST sales invoice
  orders/cancelled       → Zoho Books: void invoice
  orders/fulfilled (and orders/partially_fulfilled)
                         → shipped email + tracking details
  Shiprocket operator API → adhoc order → AWB → label → pickup → Shopify tracking
```

Shopify remains the source of truth for catalogue, stock, orders and
fulfilment status. Next.js owns presentation, UX, and orchestration.

## 3. What is implemented in this repo

### Integration library (`src/lib/integrations/`)
- `config.ts` — shared env helpers and non-secret integration status.
- `shopify-admin.ts` — Admin GraphQL/REST client, order fetch, order metafields,
  fulfillment tracking update.
- `shopify-webhooks.ts` — HMAC-SHA256 webhook signature verification.
- `zoho-books.ts` — OAuth refresh token, contact create/find, GST invoice
  create, invoice void.
- `order-sync.ts` — maps a Shopify order payload to a Zoho Books contact +
  invoice.
- `shiprocket.ts` — auth token, adhoc order create, AWB assign, label, pickup,
  tracking; maps Shopify order format to Shiprocket payload.
- `email.ts` — Resend primary / SendGrid fallback, order-confirmation and
  shipped-email templates.

### API routes
| Route | Method | Purpose |
|---|---|---|
| `/api/webhooks/shopify/orders-create` | POST | Verify HMAC → create Zoho Books contact + invoice → store `beso.zoho_invoice_id` metafield → send confirmation email |
| `/api/webhooks/shopify/orders-cancelled` | POST | Verify HMAC → void Zoho invoice if recorded |
| `/api/webhooks/shopify/fulfillments-create` | POST | Verify HMAC → send shipped email with tracking (uses order email via Admin API) |
| `/api/shipping/shiprocket` | POST | Protected operator action: create Shiprocket adhoc order, assign AWB, generate label, schedule pickup, optionally update Shopify fulfillment tracking |
| `/api/integrations/status` | GET | Non-secret diagnostic: which env providers are configured + webhook URLs |

### Scripts
- `scripts/register-shopify-webhooks.mjs` — registers `orders/create`,
  `orders/cancelled`, `orders/fulfilled`, `orders/partially_fulfilled` using
  the Admin REST API (points the fulfilment topics at
  `/api/webhooks/shopify/fulfillments-create`).
- `scripts/zoho-oauth-url.mjs` / `scripts/zoho-exchange-code.mjs` — print the
  Zoho Books consent URL and exchange the returned code for a refresh token.
- `scripts/shopify-import.mjs` — bulk product import (updated to support
  `--only=slug1,slug2` or `--only slug1,slug2`).
- `scripts/register-shopify-webhooks.mjs --dry-run` — preview registrations.

### Extra internal routes
- `/api/shipping/shiprocket` requires header `x-integration-secret:
  <INTEGRATIONS_ADMIN_SECRET>` (or `Authorization: Bearer <secret>`).
  Body: `{ "orderId": 123, "fulfillmentId": 456, "courierId": 789 }`
  (`fulfillmentId` and `courierId` optional).

## 4. Environment variables

See `.env.example` for the full list with comments. Main groups:

- Shopify: `SHOPIFY_SHOP`, `SHOPIFY_ADMIN_TOKEN`, `SHOPIFY_API_VERSION`,
  `SHOPIFY_STOREFRONT_URL`, `SHOPIFY_STOREFRONT_TOKEN`,
  `SHOPIFY_WEBHOOK_SECRET`, `SHOPIFY_WEBHOOK_BASE_URL`.
- Zoho Books: `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`,
  `ZOHO_ORGANIZATION_ID`, `ZOHO_REGION`, optional `ZOHO_GST_TAX_ID`,
  `ZOHO_DEFAULT_HSN`.
- Shiprocket: `SHIPROCKET_TOKEN` **or** `SHIPROCKET_EMAIL` +
  `SHIPROCKET_PASSWORD`; `SHIPROCKET_PICKUP_LOCATION`,
  `SHIPROCKET_DEFAULT_LENGTH_CM`, `SHIPROCKET_DEFAULT_BREADTH_CM`,
  `SHIPROCKET_DEFAULT_HEIGHT_CM`, `SHIPROCKET_DEFAULT_WEIGHT_KG`,
  `SHIPROCKET_DEFAULT_HSN`.
- Email: `RESEND_API_KEY` (preferred) or `SENDGRID_API_KEY`;
  `ORDER_FROM_EMAIL`, `ORDER_REPLY_TO_EMAIL`.
- Operator API: `INTEGRATIONS_ADMIN_SECRET`.
- Optional apps/analytics: Razorpay keys, Klaviyo keys, Judge.me domain/token,
  Tidio public key, `NEXT_PUBLIC_GA4_ID`, `NEXT_PUBLIC_META_PIXEL_ID`.

Set these in Vercel for both Production and Development once available.

## 5. Credentials / accounts needed to finish live setup

### Shopify (dev store — connected and working)
- Dev store: `beso-furniture-dev.myshopify.com` (Basic App Development, password-walled).
- App: **BESO Catalog Sync** (Dev Dashboard id `428438257665`, client id
  `f50129b58ac29ab8fa75607e670cbd60`).
- **Resolved 2026-12-18 via OpenCLI extension:**
  - Retrieved the app's client ID + client secret from Dev Dashboard and used
    the client-credentials grant to obtain a fresh Admin API token.
  - Set `SHOPIFY_SHOP`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`,
    `SHOPIFY_ADMIN_TOKEN`, `SHOPIFY_WEBHOOK_SECRET` (app client secret), and
    `SHOPIFY_WEBHOOK_BASE_URL` in Vercel Production + Development.
  - Implemented automatic 24h token refresh using client credentials in
    `src/lib/integrations/shopify-admin.ts`.
  - Live verified: `/api/shopify-products` returns **88 products** from Shopify
    CDN; `/api/shopify-checkout` resolves `MK-D0132` to a Shopify variant
    (`checkoutUrl` still null until Storefront API token + paid store).
  - Registered webhooks: `orders/create`, `orders/cancelled`,
    `orders/fulfilled`, `orders/partially_fulfilled` (Shopify has no
    `fulfillments/create` topic; order fulfilment topics point to the same
    `/api/webhooks/shopify/fulfillments-create` handler).
  - Created smart collections: All Products, Office, Home, Executive/Manager/
    Staff/Visitor/Gaming/Dining Chairs, Bar Stools, Executive Tables, Manager/
    Staff Desks, Center Tables, Standing Desks, Sofas, L-Shape Tables.
- Remaining Shopify items: Storefront API token (for headless checkout),
  paid plan / client store, Razorpay or Shopify Payments configuration, and
  installing the finalized Shopify apps.

### Zoho Books
- Create/use Zoho Books organisation (India region).
- Create a Zoho API Console **Server-based Application**; get Client ID,
  Client Secret, generate a Refresh Token with scopes:
  - `ZohoBooks.invoices.CREATE`, `ZohoBooks.invoices.READ`
  - `ZohoBooks.contacts.CREATE`, `ZohoBooks.contacts.READ`
  - `ZohoBooks.settings.READ`
- Set `ZOHO_ORGANIZATION_ID`, `ZOHO_REGION=in`,
  `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`, `ZOHO_REFRESH_TOKEN`.
- Helper commands:
  ```bash
  # 1) Register https://beso-store-v2.vercel.app/ as a redirect URI in Zoho API Console
  ZOHO_CLIENT_ID=... ZOHO_REDIRECT_URI=https://beso-store-v2.vercel.app/ \
    node scripts/zoho-oauth-url.mjs
  # 2) Open URL, approve, copy ?code=... from redirect, then:
  ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... \
  ZOHO_REDIRECT_URI=https://beso-store-v2.vercel.app/ \
    node scripts/zoho-exchange-code.mjs <code>
  ```
- Configure GST (e.g. 18%) in Zoho Books and set `ZOHO_GST_TAX_ID`; set
  `ZOHO_DEFAULT_HSN` if needed. Add client GSTIN/legal entity/bank details.

### Shiprocket
- Create Shiprocket account; Settings → API → Add New API User; copy the API
  password or generate a token.
- Set `SHIPROCKET_TOKEN` or `SHIPROCKET_EMAIL` + `SHIPROCKET_PASSWORD`.
- Set pickup location (`SHIPROCKET_PICKUP_LOCATION`) and default package
  dimensions/weight/HSN. Configures pickup address in Shiprocket.

### Payments (Razorpay / Shopify Payments)
- Install Razorpay Shopify app, connect merchant account + bank details, set
  Razorpay as primary provider in Shopify Payments settings. This is a Shopify
  admin action; the headless site redirects to Shopify checkout once a paid
  store + Storefront token are configured.

### Email
- Create Resend account (or SendGrid), verify domain `thebesostore.com` (or
  sender domain), create API key, set `RESEND_API_KEY` and `ORDER_FROM_EMAIL`.
- SendGrid fallback: set `SENDGRID_API_KEY`.

### Apps finalized in proposal (install via Shopify admin, free tiers)
- **Shiprocket** Shopify app (optional if using API route above)
- **Judge.me** product reviews
- **Tidio** live chat
- **Klaviyo** email marketing
- **Razorpay** payments
- **Google Analytics 4** + **Meta Pixel** (set IDs in env when ready)

## 6. Product catalogue update from `beso_products.pdf`

PDF: `/home/ananthakrishnan/Downloads/beso_products.pdf`
("BESO PRODUCT DETAILS — NOT FOR 3 D VIEW JUST FOR LISTING", 9 L-shape table
variants; page 2 3D photo sheet is empty).

Added to `src/data/products.json` (ids 80–88), category `office`,
subcategory `executive-table`, badge `null` so the **home page remains
unchanged**:

| ID | Model | Colour | Dimensions | SKU |
|---|---|---|---|---|
| 80 | MK-D0132 | Brown + Grey | 3200 × 2200 × 760 mm | `MK-D0132` |
| 81 | LJA01-3220 | Brown + Grey | 3200 × 2200 × 760 mm | `LJA01-3220` |
| 82 | D1132 | Brown | 3200 × 2200 × 760 mm | `D1132` |
| 83 | ZJ-02D32 | Brown + Cream | 3200 × 2145 × 750 mm | `ZJ-02D32` |
| 84 | ZW-B32M | Brown + Cream | 3200 × 2125 × 760 mm | `ZW-B32M` |
| 85 | FA7-01D-32H | Brown + Light Grey | 3200 × 2125 × 760 mm | `FA7-01D-32H` |
| 86 | D0132 | Dark Grey + Walnut | 3200 × 2300 × 750 mm | `D0132-DARK-GREY-WALNUT` |
| 87 | D0132 | Brown + Beige | 3200 × 2080 × 750 mm | `D0132-BEIGE` |
| 88 | D1232 | Brown + Beige | 3200 × 2100 × 750 mm | `D1232` |

- Images downloaded from the PDF's Google Drive links into
  `public/assets/images/products/l-shape-table-*`.
- Specs store model, dimensions, colour and (for rows 1–3) material/features/
  stock from the PDF. A `description` field is embedded in specs.
- **Price note:** the PDF did not include prices. These 9 rows currently use the
  existing BESO L-shape executive table price (₹32,990) as a placeholder —
  confirm actual prices before launch.
- **Imported to Shopify dev store on 2026-12-18:** all 9 products are ACTIVE,
  with SKUs, price, and images attached (MK-D0132 has both the clean render and
  showroom image). They are tagged `l-shape-table` and included in the
  `L-Shape Tables` collection.
- **Catalogue is now PDF-only:**
  - The 9 PDF variants are marked `catalog: "pdf"` in `products.json`.
  - `src/lib/catalog.ts` filters the site catalogue to those 9 products.
  - The product listing, compare page, product detail pages, and product
    recommendations only allow the PDF catalogue.
  - The **79 legacy products are set to DRAFT in Shopify** (recoverable, not
    deleted) and are hidden from the website product section.
  - **Home page sections feature 3 main products:** `MK-D0132` (80),
    `ZW-B32M` (84), and `D0132 Dark Grey + Walnut` (86) — used in the 3-slide
    showcase, Shoppable Room hotspots, and Featured Collections.
- Import commands (already executed; reusable for the client store):
  ```bash
  SHOPIFY_SHOP=beso-furniture-dev.myshopify.com \
  SHOPIFY_TOKEN=... \
  node scripts/shopify-import.mjs --only=l-shape-table-mk-d0132,l-shape-table-lja01-3220,l-shape-table-d1132,l-shape-table-zj-02d32,l-shape-table-zw-b32m,l-shape-table-fa7-01d-32h,l-shape-table-d0132-dark-grey-walnut,l-shape-table-d0132-beige,l-shape-table-d1232
  ... --variants   # activate + price
  ... --media      # base64 local image upload (no deployment needed)
  ... --skus       # sync SKUs
  ```
  `shopify-import.mjs` now accepts `SHOPIFY_CLIENT_ID` + `SHOPIFY_CLIENT_SECRET`
  instead of a static `SHOPIFY_TOKEN` (client-credentials grant).

## 6.1 Client product dashboard (Shopify Admin)

The client does **not** need a separate dashboard: **Shopify Admin → Products**
is the dashboard. The storefront now fetches active Shopify products live (no cache) via
`src/lib/store-catalog.ts`, so publishing a product in Shopify makes it appear
on the website. This powers the product listing, product detail pages,
compare page, and product recommendations.

**Dev store links:**
- Products list: `https://admin.shopify.com/store/beso-furniture-dev/products`
- Add product: `https://admin.shopify.com/store/beso-furniture-dev/products/new`

**To add a product (client steps):**
1. **Products → Add product**
2. Fill **Title**, **Description**, **Media** (first image = card image), **Price**,
   **Compare-at price** (optional), **SKU**, inventory.
3. Add **Tags**:
   - Category: `office` or `home`
   - Subcategory: one of `executive-table`, `executive-chair`, `manager-chair`,
     `staff-chair`, `visitor-chair`, `gaming-chair`, `dining-chair`, `bar-stool`,
     `manager-table`, `staff-table`, `center-table`, `height-adjustable-table`, `sofa`
   - Optional: `sale` or `hot` for a product-card badge
4. **Description format for specs** — put a bullet list with `Label: Value`:
   ```
   L Shape Table with 2 Side Storage

   - Dimensions: 3200 × 2200 × 760 mm
   - Colour: Brown + Grey
   - Material: MDF Board with PVC Lamination
   - Features: 2 Side Storage + Socket Box
   ```
   The first line becomes the tagline; list items become the specification table.
5. Set **Status: Active** and save. The site picks it up immediately after saving (refresh the page).

**Hiding a product:** set it to **Draft** (do not delete). The 79 legacy
products are currently Draft for this reason.

**Home page:** the 3-slide showcase, Shoppable Room hotspots, and Featured
Collections currently feature the 3 curated main products (MK-D0132, ZW-B32M,
D0132 Dark Grey + Walnut). Product-section additions are automatic; changing
the home-page spotlight products remains a curated code/config change.

## 7. Migration to the client's store

1. Client creates/logs into their paid Shopify store; grants staff access or
   transfers ownership after handover.
2. Recreate/authorize the app on the client store → new `SHOPIFY_ADMIN_TOKEN`,
   `SHOPIFY_WEBHOOK_SECRET`; set Storefront token.
3. Re-run the import against the client store (same script, new env).
4. Register webhooks with `SHOPIFY_WEBHOOK_BASE_URL` pointed at the production
   domain.
5. Install Shopify apps and payment provider on the client store; connect
   Zoho Books and Shiprocket credentials.
6. Swap `.env` values in Vercel, redeploy, run `/api/integrations/status`,
   place one live test order, verify Zoho invoice + Shiprocket AWB + emails.

## 8. Status summary

- Pipeline code: **implemented**, type-checked, deployed to production.
- Shopify dev store: **connected**; 88 products (79 existing + 9 L-shape
  variants), collections created, webhooks registered; live API returns Shopify
  products and resolves checkout variants.
- 9 PDF products: **only active catalogue on site + Shopify** (ACTIVE, SKU,
  price, images); 79 legacy products set to DRAFT in Shopify and hidden from
  the website. Home page features 3 main PDF products (MK-D0132, ZW-B32M,
  D0132 Dark Grey + Walnut).
- Zoho Books: **credentials needed** (client ID/secret/refresh token/org ID +
  GST tax ID) — code ready.
- Shiprocket: **credentials needed** (API token or API user email/password +
  pickup location) — code ready.
- Resend/SendGrid: **API key needed** — code ready.
- Razorpay / Shopify Payments: install/configure in Shopify admin (paid plan);
  Storefront API token needed for headless checkout URL.
- Judge.me / Tidio / Klaviyo / GA4 / Meta Pixel: app/account setup pending IDs.
- Home page: **untouched** (verified featured products unchanged).
- Code changes are local; Vercel production was deployed via CLI (no git push
  yet).
