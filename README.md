# Print Shipping Storefront

Architectural 3D-printed lighting, deskware, and living objects crafted to order in India.

Built with React, TypeScript, Vite, Tailwind CSS v4, **Cloudflare Pages Functions**, and **Cloudflare D1 (SQLite)**.

## Features
- **Swiss typographic editorial storefront**: Clash Display + Satoshi + Boska italic serif accents, 5-layer Typographic Echo Stack hero, sticky 80px blurred header, vertical hairline philosophy quote, asymmetrical 12-column showcase grid (8-col rect, 4-col tall pill with hover lens, 5-col circle, 7-col wide rect), 3-col service cards with rotating 64×64 geometric icons, and deep `#1e1e1e` 4-column footer.
- **Full D1 database backend** (`schema.sql` + `seed.sql`):
  - `users` & `sessions` (PBKDF2-SHA256 salted password hashes, SHA-256 hashed HttpOnly session cookies)
  - `products` & `reviews` (catalog, specs, variants, live stock, verified reviews)
  - `cart_items` (guest localStorage automatically merged into D1 upon sign-in)
  - `wishlist`, `addresses` (Indian 6-digit PIN code validation), `promo_codes` (`FIRST10`, `STUDIO150`)
  - `orders`, `order_items`, `order_events` (atomic stock decrement, server-side totals, status stepper)
  - `custom_quotes` (instant estimator backed by real filament/electricity/spares/packaging math)
  - `newsletter_subscribers`
- **Owner Studio tab**: Promote any registered email to `admin` via D1 to view incoming orders/quotes and update fulfillment status.

## Local Development
```bash
npm install
npm run build
npm run db:migrate:local
npm run db:seed:local
npm run cf:dev
```
Open `http://127.0.0.1:8788`.

## Promote an Account to Studio Owner (Admin)
```bash
npx wrangler d1 execute print-shipping-db --remote --command "UPDATE users SET role = 'admin' WHERE email = 'you@example.com';"
```

## Deploy to Cloudflare Pages + D1
1. Authenticate Wrangler (`npx wrangler login` or set `CLOUDFLARE_API_TOKEN`).
2. Create the D1 database: `npx wrangler d1 create print-shipping-db` and paste its `database_id` into `wrangler.toml`.
3. Run migrations & seed:
   ```bash
   npm run db:migrate:remote
   npm run db:seed:remote
   ```
4. Deploy:
   ```bash
   npx wrangler pages deploy dist --project-name print-shipping
   ```
