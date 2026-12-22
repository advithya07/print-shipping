-- Allow guest checkout orders (nullable user_id) and store customer contact details directly on orders.
-- Explicitly snapshots and recreates order_items and order_events so dropping orders never cascade-deletes child rows.
CREATE TABLE order_items_bak AS SELECT * FROM order_items;
CREATE TABLE order_events_bak AS SELECT * FROM order_events;

DROP TABLE order_items;
DROP TABLE order_events;

CREATE TABLE orders_new (
  id TEXT PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id TEXT,
  customer_name TEXT NOT NULL DEFAULT '',
  customer_email TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'placed' CHECK (status IN ('placed', 'printing', 'packed', 'shipped', 'delivered', 'cancelled')),
  payment_method TEXT NOT NULL CHECK (payment_method IN ('upi', 'card', 'cod')),
  payment_status TEXT NOT NULL DEFAULT 'awaiting_confirmation',
  subtotal_inr INTEGER NOT NULL,
  discount_inr INTEGER NOT NULL DEFAULT 0,
  shipping_inr INTEGER NOT NULL DEFAULT 0,
  cod_fee_inr INTEGER NOT NULL DEFAULT 0,
  total_inr INTEGER NOT NULL,
  promo_code TEXT,
  shipping_address_json TEXT NOT NULL,
  notes TEXT DEFAULT '',
  razorpay_order_id TEXT,
  razorpay_payment_id TEXT,
  razorpay_signature TEXT,
  paid_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL
);

INSERT INTO orders_new (
  id, order_code, user_id, customer_name, customer_email,
  status, payment_method, payment_status,
  subtotal_inr, discount_inr, shipping_inr, cod_fee_inr, total_inr,
  promo_code, shipping_address_json, notes,
  razorpay_order_id, razorpay_payment_id, razorpay_signature, paid_at,
  created_at, updated_at
)
SELECT
  o.id, o.order_code, o.user_id,
  COALESCE(u.name, ''),
  COALESCE(u.email, ''),
  o.status, o.payment_method, o.payment_status,
  o.subtotal_inr, o.discount_inr, o.shipping_inr, o.cod_fee_inr, o.total_inr,
  o.promo_code, o.shipping_address_json, o.notes,
  o.razorpay_order_id, o.razorpay_payment_id, o.razorpay_signature, o.paid_at,
  o.created_at, o.updated_at
FROM orders o
LEFT JOIN users u ON u.id = o.user_id;

DROP TABLE orders;
ALTER TABLE orders_new RENAME TO orders;

CREATE INDEX IF NOT EXISTS idx_orders_user ON orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_email ON orders(customer_email);
CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS idx_orders_razorpay_order_id ON orders(razorpay_order_id) WHERE razorpay_order_id IS NOT NULL;

CREATE TABLE order_items (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  variant TEXT NOT NULL,
  unit_price_inr INTEGER NOT NULL,
  quantity INTEGER NOT NULL,
  image_url TEXT NOT NULL,
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE,
  FOREIGN KEY (product_id) REFERENCES products(id)
);

INSERT INTO order_items (id, order_id, product_id, product_name, variant, unit_price_inr, quantity, image_url)
SELECT id, order_id, product_id, product_name, variant, unit_price_inr, quantity, image_url
FROM order_items_bak;

DROP TABLE order_items_bak;

CREATE TABLE order_events (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL,
  status TEXT NOT NULL,
  note TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
);

INSERT INTO order_events (id, order_id, status, note, created_at)
SELECT id, order_id, status, note, created_at
FROM order_events_bak;

DROP TABLE order_events_bak;
