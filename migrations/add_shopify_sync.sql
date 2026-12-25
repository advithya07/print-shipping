-- Add Shopify Admin API order sync tracking fields to orders (additive, non-destructive)
ALTER TABLE orders ADD COLUMN shopify_order_id TEXT;
ALTER TABLE orders ADD COLUMN shopify_order_name TEXT;
ALTER TABLE orders ADD COLUMN shopify_sync_status TEXT DEFAULT 'pending';
ALTER TABLE orders ADD COLUMN shopify_sync_error TEXT;
ALTER TABLE orders ADD COLUMN shopify_synced_at TEXT;
