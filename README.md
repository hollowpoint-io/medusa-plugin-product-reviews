# @hollowpoint/medusa-plugin-product-reviews

Native product reviews for [Medusa](https://medusajs.com) v2 — guest & email-verified reviews, Admin moderation queue, batch product rating aggregates, storefront highlights & overall summary (ready for Product JSON-LD `AggregateRating`), and hash-approved historical review import.

Authored by Billy Mahmood. Maintained by [Hollowpoint](https://hollowpoint.io). MIT licensed.

## Install

```bash
npm install @hollowpoint/medusa-plugin-product-reviews
```

```ts
// medusa-config.ts
module.exports = defineConfig({
  plugins: [
    "@hollowpoint/medusa-plugin-product-reviews",
  ],
})
```

Then run migrations:

```bash
npx medusa db:migrate
```

Built and tested against Medusa `>=2.17 <3`. Set `REVIEWS_ENABLED=false` as an instant runtime kill-switch if you ever need to disable review routes without removing data.

### Medusa Admin Vite Dedupe (npm 10+)

If your Medusa host uses npm 10+ and Admin plugin pages throw `No QueryClient set`, add `resolve.dedupe` under `admin.vite` in `medusa-config.ts` so Vite shares `@medusajs/dashboard`'s single React Query context:

```ts
admin: {
  vite: () => ({
    resolve: {
      dedupe: [
        "react",
        "react-dom",
        "react-router",
        "react-router-dom",
        "@tanstack/react-query",
        "@tanstack/query-core",
      ],
    },
  }),
},
```

## What you get

- **Guest & verified submission** (`POST /store/reviews`) — no customer login required, pending moderation by default, duplicate protection per normalized email + product, honeypot + rate limiting, and non-enumerating `202` acknowledgement
- **Privacy-safe public projections** — approved public reads never expose reviewer email, customer ID, or internal moderation metadata
- **Batch rating aggregates** (`GET /store/reviews/aggregates?product_ids=...`) — fetch star averages and counts for up to 100 products in a single collection-grid query (filtered to published products in the caller's sales channels)
- **Homepage highlights & weighted summary** (`GET /store/reviews/highlights`, `GET /store/reviews/summary`) — weighted across individual approved reviews for visible published products
- **Admin moderation page (`Reviews`)** — filter by status (`pending` / `approved` / `rejected`), bulk approve or reject with required rejection reason
- **Dry-run history import** (`POST /admin/reviews/import`) — preview normalized batches (up to 100 rows) with SHA-256 `approval_hash`, idempotent reruns, and exception reporting before writing
- **Optional RBAC synergy** — enforces `catalog.manage` automatically when `@hollowpoint/medusa-plugin-staff-permissions` is installed; uses standard Medusa Admin auth when standalone

## API

| Method | Path | Notes |
|---|---|---|
| `GET` | `/store/reviews` | `?product_id=&limit=&offset=` — approved reviews + product aggregate |
| `POST` | `/store/reviews` | Guest review submission (pending moderation) |
| `GET` | `/store/reviews/aggregates` | `?product_ids=id1,id2` (up to 100 IDs) |
| `GET` | `/store/reviews/highlights` | `?limit=1..6` — approved highlights for visible published products |
| `GET` | `/store/reviews/summary` | Weighted overall approved rating summary |
| `GET` | `/admin/reviews` | `?status=&limit=&offset=` — Admin moderation queue |
| `POST` | `/admin/reviews/status` | `{ ids, status, reason? }` — bulk approve / reject |
| `POST` | `/admin/reviews/import` | Dry-run preview (`apply: false`) + hash-approved apply (`apply: true`) |

## Develop

```bash
npm install
npm run leak-scan
npm run lint
npm test
npm run build
```

## Built & Maintained by Hollow Point

Built and maintained by **[Hollow Point](https://hollowpoint.io/?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=product-reviews)** — a UK ecommerce engineering consultancy and **[Official Medusa Expert](https://medusajs.com/experts/hollowpoint-io)**.

We extract and open-source these MIT Medusa.js v2 plugins from real Shopify-to-Medusa.js builds so engineering teams do not have to rebuild core commerce primitives from scratch.

**Need engineering help on a live Medusa.js store?**

- **Shopify-to-Medusa.js migrations:** full data migration (products, customers, order history, redirects, and content), custom Next.js storefronts, and Medusa Cloud deployment — [Ecommerce Migrations](https://hollowpoint.io/ecommerce-migration?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=product-reviews)
- **Custom MedusaJS plugins & integrations:** ERPs, fulfilment and WMS, custom payment gateways, B2B/wholesale workflows, and ongoing upgrade retainers — [MedusaJS Development](https://hollowpoint.io/medusa-development?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=product-reviews)
- **Browse all 11 MIT plugins & live Medusa Admin screenshots:** [hollowpoint.io/medusa-plugins](https://hollowpoint.io/medusa-plugins?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=product-reviews)

**Get in touch:** email [hi@hollowpoint.io](mailto:hi@hollowpoint.io) or book a scoping call at [hollowpoint.io/contact](https://hollowpoint.io/contact?utm_source=github&utm_medium=readme&utm_campaign=medusa_plugins&utm_content=product-reviews).

## License

MIT. See [LICENSE](./LICENSE).
