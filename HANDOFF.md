# BESO Store — Agent Handoff

_Last updated: 2026-12-23_

This file is the working handoff for a new agent picking up the BESO website,
Shopify backend, 3D/AR catalogue, and client-review work.

---

## 1. Ground truth / quick start

| Item | Value |
|---|---|
| Working repo | `/home/ananthakrishnan/beso-store-work` |
| Git remote | `https://github.com/ananthakrishnan754/beso-store.git` |
| Branch | `main` |
| Live production | https://beso-store-v2.vercel.app |
| Dev store admin | https://admin.shopify.com/store/beso-furniture-dev |
| Dev storefront | https://beso-furniture-dev.myshopify.com |
| Local dev server | `PORT=3001 npm run dev` in the working repo |
| Build | `npm run build` |
| Deploy (used because auto-deploy from git wasn’t reliable) | `vercel deploy --prod --yes` (from repo linked to `beso-store-v2`) |
| Separate preview clone | `/home/ananthakrishnan/beso-store-color-preview` → https://beso-store-color-preview.vercel.app (separate repo `beso-store-color-preview`) |

**IMPORTANT — uncommitted work:** At handoff time there are many uncommitted
changes in the working tree (backend integration layer, 9 new products,
transparent PNGs, 9 integrated GLBs, docs, catalog changes, etc.). Recent
production deploys were done with the Vercel CLI from this working tree, so
**live may be ahead of `git`**. Do **not** `git reset --hard` / `git checkout .`.
Review `git status` and commit/push only when the user explicitly says push.

Git HEAD at handoff is around `0a47028` (latest committed work before the
uncommitted catalog/backend/3D changes).

---

## 2. Architecture

- **Frontend:** Next.js 14 App Router (`src/app`), Tailwind CSS, TypeScript.
- **Commerce:** Shopify is the system of record (products, orders, fulfillment).
- **Backend orchestration:** Next.js API routes (Vercel serverless).
- **Accounting:** Zoho Books (invoices/contacts) — code ready, credentials pending.
- **Logistics:** Shiprocket (AWB/labels/tracking) — code ready, credentials pending.
- **Email:** Resend primary, SendGrid fallback — code ready, API key pending.
- **Payments:** Razorpay / Shopify Payments configured in Shopify Admin (pending
  paid store + merchant details).
- **3D/AR:** Per-product GLB files in `public/assets/models/products/<slug>.glb`,
  rendered with `@google/model-viewer` on product pages and in “View in Room”.
- **Hosting:** Vercel (`beso-store-v2` project).

---

## 3. What has been built / changed

### Theme / visual
- **Three themes in the header theme toggle:** Black → White → Rich Amber → Black.
- Rich Amber is the client-approved third theme, primary **`#96581B`** (exact logo
  colour), secondary/hover shades from the client palette (`#FC8715`, `#FC7F04`,
  gold `#E09A45`), warm obsidian surfaces.
- Amber fixes:
  - All accent text is white/cream (`[data-theme='rich-amber'] [class*='text-accent']`).
  - Brown-on-dark text removed.
  - `.text-gradient` bug fixed (gradient was overlaying text due to
    `background` shorthand resetting `background-clip`).
  - Featured showcase icons kept, coloured brand accent, shown on white circles.
  - Showcase secondary buttons use white background + brand text; primary CTA
    uses brand background + white text.
  - Product-page dark-amber preview palette is scoped to
    `data-product-theme='f36718'`, `?palette=white` gives a white-accent variant,
    and the light theme remains the previous light theme.
- Footer simplified:
  - Removed Office Chairs and Desks columns.
  - Removed duplicate bottom store-address block.
  - Removed LinkedIn icon; added Pinterest + YouTube.
  - Updated social links (Instagram `besofurniture_hyd`, YouTube
    `@thebesofurniture`, Pinterest `thebesofurniture`, Facebook share link).
- Featured Collections / ProductCard images now use white/theme surfaces and
  `object-contain` (no cropping/stretching).
- Homepage flagship image card: large 16:9 container, product image
  `object-contain`, card background uses theme `bg-surface` (not fixed white).

### Home page
- Featured Showcase slides now show the **3 main L-shape tables**:
  - `MK-D0132` (id 80) — Brown + Grey
  - `ZW-B32M` (id 84) — Brown + Cream
  - `D0132 Dark Grey + Walnut` (id 86)
- Shoppable Room hotspots use those 3 products.
- Featured Collections grid uses those 3 products (3-column).
- Home hero / AR / showroom / related works / testimonials sections kept.
- Header map link + footer + sticky showroom button use new Google Maps links:
  - Store: `https://maps.app.goo.gl/SvXdqnLb9Jdx9hBx8`
  - Warehouse: `https://maps.app.goo.gl/vLGV7kZhVfL5CLY39`

### Catalogue / products
- Added the **9 L-shape table variants** from `beso_products.pdf` as products
  ids **80–88**, tagged `catalog: "pdf"`, category `office`,
  subcategory `executive-table`.
- `src/lib/catalog.ts` filters the website catalogue to those 9 products.
- Product listing `/products`, product detail, compare page, and product
  recommendations all read live Shopify active products with local fallback
  (`src/lib/store-catalog.ts`).
- The 79 legacy products were set to **DRAFT** in Shopify (not deleted) and are
  hidden from the website catalogue.
- Exact product mapping and specs are in section 5 below.
- Product prices are currently placeholder **₹32,990** because the PDF had no
  prices — confirm with client before launch.
- Reviews carousel on product page; wishlist button beside Add to Cart / View in
  Room / Compare; compare selection badge is white; checkout button is on cart
  and goes to `/checkout` (pre-Shopify checkout request flow).

### Shopify / backend integration layer
Implemented in `src/lib/integrations/`:
- `config.ts` — env helpers + non-secret integration status.
- `shopify-admin.ts` — Admin GraphQL/REST client; automatic 24h token refresh
  using client credentials (`SHOPIFY_CLIENT_ID` / `SHOPIFY_CLIENT_SECRET`);
  order metafields; fulfillment tracking update.
- `shopify-webhooks.ts` — HMAC verification (`SHOPIFY_WEBHOOK_SECRET`).
- `zoho-books.ts` — OAuth refresh token, contact create/find, GST invoice create,
  invoice void.
- `order-sync.ts` — Shopify order → Zoho contact + invoice mapping.
- `shiprocket.ts` — auth/login, ad-hoc order create, AWB assign, label generate,
  pickup schedule, tracking, Shopify order payload mapping.
- `email.ts` — Resend/SendGrid order-confirmation and shipped-email templates.

API routes:
- `POST /api/webhooks/shopify/orders-create` — Zoho invoice + confirmation email.
- `POST /api/webhooks/shopify/orders-cancelled` — void Zoho invoice.
- `POST /api/webhooks/shopify/fulfillments-create` — handles Shopify
  `orders/fulfilled` / `orders/partially_fulfilled`; sends shipped email.
  (Shopify has **no `fulfillments/create` webhook topic**; the route name is
  legacy-friendly.)
- `POST /api/shipping/shiprocket` — protected operator route
  (`INTEGRATIONS_ADMIN_SECRET`) to create Shiprocket order, AWB, label, pickup,
  optional Shopify tracking push.
- `GET /api/integrations/status` — non-secret env/provider status + webhook URLs.

Scripts:
- `scripts/register-shopify-webhooks.mjs` — registers `orders/create`,
  `orders/cancelled`, `orders/fulfilled`, `orders/partially_fulfilled` via Admin
  REST; supports `--dry-run`.
- `scripts/zoho-oauth-url.mjs` + `scripts/zoho-exchange-code.mjs` — Zoho OAuth
  consent URL / code→refresh-token exchange.
- `scripts/shopify-import.mjs` — product importer; supports
  `--only=slug1,slug2` / `--only slug1,slug2`, `--variants`, `--media`, `--skus`;
  image attachment now supports local base64 upload (no deployment needed) and
  client-credentials token fallback.

Docs / env:
- `docs/INTEGRATIONS.md` — finalized integration plan, credentials checklist,
  product ADD instructions, client dashboard steps.
- `SHOPIFY.md` — Shopify status + setup notes (updated with latest status).
- `.env.example` — full env variable template (real secrets only in Vercel).
- `.gitignore` — updated to allow `.env.example`.

### Shopify dev store current state
- Store: `beso-furniture-dev.myshopify.com` (password-walled).
- App: **BESO Catalog Sync** (Dev Dashboard id `428438257665`, org dashboard
  `https://dev.shopify.com/dashboard/223726392/apps/428438257665/settings`).
- Vercel Production + Development env set: `SHOPIFY_SHOP`,
  `SHOPIFY_ADMIN_TOKEN`, `SHOPIFY_CLIENT_ID`, `SHOPIFY_CLIENT_SECRET`,
  `SHOPIFY_WEBHOOK_SECRET`, `SHOPIFY_WEBHOOK_BASE_URL`.
- 9 active products (the L-shape tables), 79 legacy products DRAFT (total 88).
- 17 smart collections created (All Products, Office, Home, chairs, desks,
  tables, sofas, L-Shape Tables, etc.).
- Webhooks registered: `orders/create`, `orders/cancelled`, `orders/fulfilled`,
  `orders/partially_fulfilled`, pointing at `https://beso-store-v2.vercel.app`.
- **Still pending:** Storefront API token (headless checkout URL remains null),
  paid store/client migration, Razorpay/Shopify Payments setup, and app installs.

### Locations / Contact
- Contact page removes old Bangalore address; uses Hyderabad store + Hyderabad
  warehouse:
  - Store: `5-8-91/5, Mahesh Nagar Colony, Abids, Hyderabad, Telangana 500001`
  - Warehouse: `Kattedan Rd, Telangana NGOs Colony, Rajendranagar Mandal,
    Hyderabad, Telangana 500077`
- Contact info boxes moved below Bulk & Corporate Orders section.
- Added contact / consultation form (`src/components/ContactForm.tsx`):
  WhatsApp handoff, store/warehouse info, intent select; Book Consultation
  buttons redirect to `/contact?intent=consultation#contact-form`.
- Header, footer, floating showroom button, home showroom sections, About
  page, Compare/Get Directions links all use new store link.
- About page started year changed to 2019; years updated to
  2019 / 2021 / 2022 / 2023 / Today; heading “Building Since 2019”; locations
  changed Abids, Hyderabad; location references updated.

### 3D / AR
- **Final per-product 3D models are from `/home/ananthakrishnan/codex/beso-ar-models`**
  (Blender-built hard-surface desk catalogue) and were copied to
  `public/assets/models/products/<slug>.glb` for all 9 active products.
- Product page: `ProductGalleryZoom` has **Studio View / 3D View (360°) /
  Dimensions**; 3D lazy-loads `model-viewer`; `View in Room (AR)` uses
  `resolveProductModel(slug, subcategory)` and per-product GLB.
- Earlier experimental AI route (in HDD `3d-work`): Hunyuan3D-2mini shape +
  Hunyuan3D-2 texture works on RTX 4050 6GB with custom dependency fixes but
  had texture artifacts. COLMAP+OpenMVS pipeline is built and tested for real
  multi-angle photogrammetry; ChatGPT-generated views were not geometrically
  consistent (only 2/9 matched in COLMAP).
- Stable Fast 3D OOMs on 6GB; Hunyuan3D-2 full/mini texture is heavy; do not
  present AI-generated approximations as final client-ready models without
  cleanup.
- Local preview page for the executive desk (development aid, not part of repo):
  served from `/home/ananthakrishnan/oc/.playwright-mcp/beso-3d-preview/`
  at `http://localhost:8010` when the Python server is running; it was later
  replaced with `codex/furniture-ar-desk/executive_desk.glb`; the site now uses
  the `codex/beso-ar-models` nine models.

---

## 4. File map (important files)

### App pages / routes
| File | Purpose |
|---|---|
| `src/app/page.tsx` | Home page composition |
| `src/app/products/page.tsx` | Product listing; live Shopify catalog + filters |
| `src/app/products/[slug]/page.tsx` | Product detail, 3D model resolution, specs, gallery |
| `src/app/compare/page.tsx` | Server wrapper for compare |
| `src/app/compare/CompareClient.tsx` | Client compare UI (products passed as prop) |
| `src/app/about/page.tsx` | About metadata + AboutView |
| `src/app/contact/page.tsx` | Contact page, locations, form placement |
| `src/app/checkout/page.tsx` | Place Order/checkout request flow (WhatsApp handoff) |
| `src/app/api/shopify-products/route.ts` | Live active Shopify products (fallback catalog) |
| `src/app/api/shopify-checkout/route.ts` | Variant lookup via Admin + Storefront checkout when available |
| `src/app/api/webhooks/shopify/orders-create/route.ts` | Order → Zoho invoice + confirmation email |
| `src/app/api/webhooks/shopify/orders-cancelled/route.ts` | Order cancel → void Zoho invoice |
| `src/app/api/webhooks/shopify/fulfillments-create/route.ts` | Fulfilled/partially fulfilled → shipped email |
| `src/app/api/shipping/shiprocket/route.ts` | Operator Shiprocket shipment API |
| `src/app/api/integrations/status/route.ts` | Non-secret integration status endpoint |
| `src/app/layout.tsx` | Fonts, metadata, theme restoring script, CartProvider, header/footer/concierge |

### Components
| File | Purpose |
|---|---|
| `src/components/Header.tsx` | Nav, announcement bar, 3-theme cycle toggle, cart |
| `src/components/Footer.tsx` | Footer links, showroom/warehouse contact, socials |
| `src/components/AboutView.tsx` | About page experience/timeline |
| `src/components/ContactForm.tsx` | Consultation/contact form → WhatsApp handoff |
| `src/components/CartDrawer.tsx` | Cart drawer, Keep Shopping / Order via WhatsApp / Place Order |
| `src/components/CheckoutButton.tsx` | Product page Add to Cart/checkout |
| `src/components/ProductCard.tsx` | Product card, transparent image handling, quick actions |
| `src/components/ProductGalleryZoom.tsx` | Studio image / 3D / Dimensions tabs |
| `src/components/Product3DViewer.tsx` | Legacy interactive 3D viewer component |
| `src/components/ProductMeasurements.tsx` | Blueprint/measurements and transparent image |
| `src/components/ProductRecommendations.tsx` | Similar products live catalog |
| `src/components/ProductReviewsSection.tsx` | Reviews carousel + review form |
| `src/components/WishlistButton.tsx` | Product page wishlist toggle |
| `src/components/ProductPageTheme.tsx` | Scoped product-page palette preview (`f36718` / white) |
| `src/components/FeaturedSlideOverShowcase.tsx` | Home 3-slide flagship showcase (3 main products) |
| `src/components/ShoppableRoomHotspots.tsx` | Home Horizon/Themed room hotspots (3 main products) |
| `src/components/ShowroomHighlight.tsx` | Home showroom/warehouse location section |
| `src/components/FloatingConcierge.tsx` | Floating showroom / map / WhatsApp controls |
| `src/components/ViewInYourRoom.tsx` | View in Room modal; per-product GLB |
| `src/components/designs/current-home.tsx` | Home sections composition |
| `src/components/RelatedWorksSection.tsx` | Portfolio/related works section |
| `src/components/HomeTestimonials.tsx` | Home testimonials |
| `src/components/Reveal.tsx`, `ScrollFX.tsx`, `ScrollProgress.tsx`, `HeroVideo.tsx` | Home visual/interaction utilities |

### Libs / data
| File | Purpose |
|---|---|
| `src/lib/catalog.ts` | PDF product filter (9 active products), main product IDs |
| `src/lib/store-catalog.ts` | Live Shopify active product fetch + mapping + fallback |
| `src/lib/themes.ts` | Theme IDs/definitions incl. `rich-amber` |
| `src/lib/arModels.ts` | Per-product model URL + AR fallback mapping |
| `src/lib/site-config.ts` | Site/brand constants |
| `src/lib/shopify.ts`, `shopify-cart.ts` | Existing Shopify helpers |
| `src/lib/integrations/*` | Finalized backend middleware (see §3) |
| `src/context/CartContext.tsx` | Cart + wishlist localStorage context |
| `src/data/products.json` | Products (88 records; 9 PDF active + legacy data) |
| `public/assets/images/products/l-shape-table-*.png` | New ChatGPT-generated transparent PNGs for 9 products |
| `public/assets/models/products/l-shape-table-*.glb` | New Blender models for 9 products |
| `public/assets/models/products/*.glb` | Legacy 79 shape-only models |
| `public/assets/models/products/l-shape-table-{slug}.glb` | Integrated per-product 3D files |

### Docs / scripts / config
| File | Purpose |
|---|---|
| `HANDOFF.md` | This handoff |
| `SHOPIFY.md` | Shopify pipeline/status |
| `docs/INTEGRATIONS.md` | Finalized stack, credentials, client product/admin steps |
| `.env.example` | Env template (no secrets) |
| `scripts/register-shopify-webhooks.mjs` | Register Shopify webhooks |
| `scripts/shopify-import.mjs` | Shopify import/activate/media/SKU sync |
| `scripts/zoho-oauth-url.mjs`, `zoho-exchange-code.mjs` | Zoho Books OAuth helpers |
| `package.json`, `next.config.js`, `tailwind.config.ts`, `tsconfig.json`, `postcss.config.js` | Framework config |

---

## 5. Active product catalogue (beso_products.pdf)

All 9 are category `office`, subcategory `executive-table`, status ACTIVE in
Shopify, and have both a transparent PNG + per-product GLB in the repo.

| ID | Model | Slug | Colour | Dimensions (mm) | SGD/approx price |
|---:|---|---|---|---|---:|
| 80 | MK-D0132 | `l-shape-table-mk-d0132` | Brown + Grey | 3200 × 2200 × 760 | ₹32,990 (placeholder) |
| 81 | LJA01-3220 | `l-shape-table-lja01-3220` | Brown + Grey | 3200 × 2200 × 760 | ₹32,990 |
| 82 | D1132 | `l-shape-table-d1132` | Brown | 3200 × 2200 × 760 | ₹32,990 |
| 83 | ZJ-02D32 | `l-shape-table-zj-02d32` | Brown + Cream | 3200 × 2145 × 750 | ₹32,990 |
| 84 | ZW-B32M | `l-shape-table-zw-b32m` | Brown + Cream | 3200 × 2125 × 760 | ₹32,990 |
| 85 | FA7-01D-32H | `l-shape-table-fa7-01d-32h` | Brown + Light Grey | 3200 × 2125 × 760 | ₹32,990 |
| 86 | D0132 Dark Grey + Walnut | `l-shape-table-d0132-dark-grey-walnut` | Dark Grey + Walnut | 3200 × 2300 × 750 | ₹32,990 |
| 87 | D0132 Beige | `l-shape-table-d0132-beige` | Brown + Beige | 3200 × 2080 × 750 | ₹32,990 |
| 88 | D1232 | `l-shape-table-d1232` | Brown + Beige | 3200 × 2100 × 750 | ₹32,990 |

- PDF: `/home/ananthakrishnan/Downloads/beso_products.pdf`.
- Final models: `/home/ananthakrishnan/codex/beso-ar-models/products/01...09/model.glb`,
  copied to `public/assets/models/products/<slug>.glb`.
- Final transparent images: `public/assets/images/products/l-shape-table-*.png`;
  the same source images were uploaded to Shopify media for those products.
- Main 3 on home: ids 80, 84, 86.

---

## 6. Accounts / credentials status

**In Vercel (Production + Development) — set, not in git:**
- `SHOPIFY_SHOP`, `SHOPIFY_ADMIN_TOKEN`, `SHOPIFY_CLIENT_ID`,
  `SHOPIFY_CLIENT_SECRET`, `SHOPIFY_WEBHOOK_SECRET`,
  `SHOPIFY_WEBHOOK_BASE_URL`.

**Need credentials / account access before live backend can work:**
1. **Zoho Books** — create/use client organisation (or dev org); API Console
   server-based app → `ZOHO_CLIENT_ID`, `ZOHO_CLIENT_SECRET`,
   `ZOHO_REFRESH_TOKEN`, `ZOHO_ORGANIZATION_ID`, `ZOHO_REGION=in`,
   optional `ZOHO_GST_TAX_ID`, `ZOHO_DEFAULT_HSN`. Use
   `scripts/zoho-oauth-url.mjs` then `scripts/zoho-exchange-code.mjs`.
2. **Shiprocket** — API user/email+password or static token;
   `SHIPROCKET_EMAIL`/`SHIPROCKET_PASSWORD` or `SHIPROCKET_TOKEN`;
   `SHIPROCKET_PICKUP_LOCATION`, default package dimensions/weight/HSN.
3. **Email** — Re`RESEND_API_KEY` (preferred) or `SENDGRID_API_KEY`;
   `ORDER_FROM_EMAIL`, `ORDER_REPLY_TO_EMAIL`.
4. **Razorpay / Shopify Payments** — install/configure in client/paid Shopify
   Admin; merchant account, KYC, bank details.
5. **Shopify Storefront API token** — for live headless checkout URL
   (`SHOPIFY_STOREFRONT_URL`, `SHOPIFY_STOREFRONT_TOKEN`).
6. **Shopify apps/analytics** — Judge.me, Tidio, Klaviyo, GA4, Meta Pixel IDs.

> Client accounts must own production Zoho/Shiprocket/Razorpay/email apps.
> Do not reuse personal accounts for the client’s live store; dev/temporary
> accounts can be used for testing until handoff. No real credentials are in
> git; `dl-shape.sh` on HDD contains a HuggingFace token — do not copy it into
> any repo; consider rotating it.

### Client product management
Shopify Admin → Products is the dashboard:
- Add product → title, description, media, price, SKU.
- Tags: `office` or `home`, plus subcategory one of:
  `executive-table`, `executive-chair`, `manager-chair`, `staff-chair`,
  `visitor-chair`, `gaming-chair`, `dining-chair`, `bar-stool`, `manager-table`,
  `staff-table`, `center-table`, `height-adjustable-table`, `sofa`.
- Optional `sale`/`hot`.
- Specs: put a bullet list in Description with `Label: Value` (first line
  becomes tagline); e.g.
  `- Dimensions: 3200 × 2200 × 760 mm`, `- Colour: Brown + Grey`, etc.
- Set status **Active** and save. The site fetches live active products
  (`store-catalog.ts`) and renders within seconds after refresh.
- Set **Draft** to hide. Do not delete legacy products unless requested.
- Changing the 3 home spotlight products currently requires editing the
  curated IDs in `src/lib/catalog.ts` / replacing their assets (not a Shopify
  toggle yet). The client-facing product listing/section is automatic.

---

## 7. 3D / photogrammetry notes & HDD

HDD mount (connected HDD):
- `/media/ananthakrishnan/C88AA8DB8AA8C6F21/3d-work`
  - `colmap-openmvs/` — built COLMAP+OpenMVS; `run_pipeline.sh`
  - `hy-models/` — Hunyuan3D-2mini + Hunyuan3D-2 paint/delight weights
  - `hy2env/`, `hy2gp/`, `sf3d/`, `venv/`, `rembg/`, `weights/`, `batch-out/`
  - `hy2gp/headless_texgen.py` — our headless Hunyuan3D-2mini shape + texture
    script (mmgp profile 4)
  - `inputs/lshape-reference/views/` — 9 ChatGPT-generated separate views
    (not geometrically consistent for SfM)
  - `outputs/lshape-reference/lshape-reference-textured.glb` — experimental
    Hunyuan textured model (not used on site; texture artifacts)
  - `outputs/lshape-reference-colmap/` — failed COLMAP attempt on AI views
- `/media/ananthakrishnan/DATA` — 518GB free; use this for future datasets.
  C88 HDD has ~62GB free. Internal `/` had only a few GB free at handoff.
- `/home/ananthakrishnan/codex/furniture-ar-desk/` — Blender source/GLB/USDZ +
  previews for the desk; used as early reference.
- `/home/ananthakrishnan/codex/beso-ar-models/` — **final nine Blender-built
  per-product desk models** (GLB, USDZ, .blend, references, textures,
  `README.md`, `model_manifest.json`, `catalogue.html`).
- `/home/ananthakrishnan/Downloads/beso_products.pdf` — original product sheet
  (9 L-shape tables); page 2 3D photo sheet is empty.
- `/home/ananthakrishnan/oc/.playwright-mcp/` — review screenshots and preview
  artifacts (not part of repo).

**Best 3D route:**
- COLMAP+OpenMVS for real multi-angle photos:
  `./run_pipeline.sh <images_dir> <work_dir> -r 1 -t 4096 -m 640`
  Needs 7–20+ overlapping real photos per product; tested successfully on 12
  synthetic views (40,998 verts / 81,909 faces / 2048 texture / 1.9MB GLB).
- For the 9 table products, final client-ready models are the Blender-built
  `codex/beso-ar-models` models, all integrated.
- If new products need models, either use Blender hard-surface modeling from
  measurements/ortho references or capture real multi-angle photos for
  COLMAP+OpenMVS. Do not use AI-generated single views as a perfect replica
  without review; texture pipeline on 6GB VRAM has artifacts/limits.
- Hunyuan shape-only command (for quick prototypes):
  `hy2env` + `U2NET_HOME`, `HF_HUB_OFFLINE=1`, `HY3DGEN_MODELS`, run
  `python hy-generate.py <image> --no-rembg --out <file>.glb --steps 5 --octree 380 --profile 4`.

---

## 8. Known caveats / pending items

1. **Uncommitted changes** — see §1. Commit/push only after user approval.
2. **Product prices** — placeholders ₹32,990 from previous L-shape listing; client
   did not supply prices in the PDF.
3. **Shopify Storefront token** missing; `api/shopify-checkout` returns
   `variantId` but `checkoutUrl: null`. Live checkout page is currently a
   WhatsApp order request flow. Client paid store/payment setup needed.
4. **Zoho / Shiprocket / Resend credentials** missing; webhook routes return
   503 when Zoho not configured. Set env then register webhooks/run a test order.
5. **GST tax** — without `ZOHO_GST_TAX_ID`, Zoho invoice creation warns and
   creates invoice without tax_id; configure GST tax in Zoho Books.
6. **Client apps** — Judge.me, Tidio, Klaviyo, GA4, Meta Pixel not installed /
   configured; env placeholders exist.
7. **3D model AR for new products** — per-product slug GLB must exist at
   `public/assets/models/products/<slug>.glb`; `ViewInYourRoom` resolves the
   slug URL directly. If missing, AR modal can error; 3D View falls back to
   `office-table.glb` for `executive-table` category.
8. **Header/footer map links** updated to new maps; old store map link removed.
9. **Old 79 products** are DRAFT in Shopify; re-activate if they are needed.
10. **OpenCLI automation** (only if continuing browser work): extension is
    installed; Chrome profile contexts observed: `68ngs69n` = ChatGPT account
    `memoriesofus754@gmail.com`; `pxg8g5ek` = default profile. Restart daemon
    with `opencli daemon restart`; use background tabs (`tab new --window
    background`) because the user may be using the screen. Never print/store
    passkeys or tokens.
11. **PDF input** in chat cannot be read directly; extracted mapping from
    `beso_products.pdf` is recorded above and in `model_manifest.json`.
12. **Home spotlight** is curated to 3 products; product-listing additions from
    Shopify do not automatically change home slides.

---

## 9. Useful commands

```bash
cd /home/ananthakrishnan/beso-store-work
npm run dev -- -p 3001          # or PORT=3001 npm run dev
npm run build
npx tsc --noEmit
git status --short
vercel deploy --prod --yes      # main site deploy (when linked)

# Register Shopify webhooks (after env set)
SHOPIFY_SHOP=beso-furniture-dev.myshopify.com \
SHOPIFY_ADMIN_TOKEN=... \
SHOPIFY_WEBHOOK_BASE_URL=https://beso-store-v2.vercel.app \
node scripts/register-shopify-webhooks.mjs

# Import/activate/media/SKUs for selected products
SHOPIFY_SHOP=beso-furniture-dev.myshopify.com \
SHOPIFY_CLIENT_ID=... SHOPIFY_CLIENT_SECRET=... \
node scripts/shopify-import.mjs --only=slug1,slug2 [--variants|--media|--skus]

# Zoho OAuth helpers
ZOHO_CLIENT_ID=... ZOHO_REDIRECT_URI=https://beso-store-v2.vercel.app/ node scripts/zoho-oauth-url.mjs
ZOHO_CLIENT_ID=... ZOHO_CLIENT_SECRET=... node scripts/zoho-exchange-code.mjs <code>

# 3D photogrammetry
cd /media/ananthakrishnan/C88AA8DB8AA8C6F21/3d-work/colmap-openmvs
./run_pipeline.sh <images_dir> <work_dir> -r 1 -t 4096 -m 640
```

## 10. Live links

- Main site: https://beso-store-v2.vercel.app
- Shopify dev Admin: https://admin.shopify.com/store/beso-furniture-dev
- Dev Dashboard app: https://dev.shopify.com/dashboard/223726392/apps/428438257665/settings
- Shopify dev storefront: https://beso-furniture-dev.myshopify.com
- Separate amber-preview clone: https://beso-store-color-preview.vercel.app
- 9 active product pages are listed in §5.
