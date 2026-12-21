# Print Shipping — Product Truth

- **Business:** Print Shipping, a VAROM initiative and independent India-based 3D-printing studio crafting architectural deskware, lighting, and homeware on demand (founded by Advithya Bhardwaj and Vanshika Bhatt).
- **Platform:** Web e-commerce storefront (`print-shipping.pages.dev`) built with React, TypeScript, Vite, Tailwind CSS v4, Cloudflare Pages Functions, and Cloudflare D1 (SQLite).
- **Audience:** Design-conscious remote workers, students, architects, and creators in India looking for minimal, durable, locally printed physical objects without mass-market clutter.
- **Visitor Mode:** Persuade + Operate (editorial gallery storefront converting into a crisp shopping bag, user account, checkout, order tracking, and custom-print quote estimator).
- **Pricing & Currency:** Indian Rupees (INR / Rs), grounded in Print Shipping's real unit economics (solo items and sets Rs 349 to Rs 1,699, free prepaid shipping above Rs 999, Rs 73 flat prepaid shipping below Rs 999, +Rs 35 COD fee).
- **Core Capabilities:**
  - Browse, filter, sort, and inspect 15 signature 3D-printed objects across Lighting, Desk, Living, and Sets with variant finishes and real print specs (weight, layer height, print hours, dimensions).
  - Full account system backed by Cloudflare D1 (register, sign in, sign out, PBKDF2-SHA256 salted password hashes, HttpOnly session cookies).
  - Saved addresses (6-digit Indian PIN code validation), wishlist persistence, order history with status timeline, and verified product reviews.
  - Persistent shopping bag (guest localStorage seamlessly merged into D1 upon sign-in), promo code validation (`FIRST10`), checkout placement (clearly labeled as order placement / awaiting UPI confirmation until live payment gateway integration).
  - Interactive Custom Print Estimator & quote submission stored in D1.
  - Newsletter signup stored in D1.
  - Owner Studio tab (restricted to `role = 'admin'` in D1) for viewing incoming orders and updating order fulfillment status.
- **Pinned Aesthetic Direction (from user brief):** Swiss minimalist brutalist typography-first storefront: `#f2f2f2` ground, `#111111` ink, gray scale `#bfbfbf`–`#d9d9d9` echo stack, `Clash Display` bold headlines, `Satoshi` body, contrasting editorial serif italic accent word, sticky 80px blurred header with uppercase links and inverting pill button, vertical hairline narrative section, asymmetrical 12-column showcase grid (8-col rect, 4-col tall pill, 5-col circle, 7-col wide rect) with grayscale-to-color and 1.05x hover, 3-col service cards with 64x64 rotating geometric icons, and deep `#1e1e1e` 4-col footer.
- **Synthetic / Placeholder Labels:** Demo catalog stock quantities and sample initial reviews are clearly studio seed entries; checkout uses honest "Order Placed — Awaiting UPI Confirmation" / "Cash on Delivery" states without claiming a live payment charge occurred.
