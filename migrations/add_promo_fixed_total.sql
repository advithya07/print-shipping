-- Support test/override coupons that set an exact payable order total with free shipping.
ALTER TABLE promo_codes ADD COLUMN fixed_total_inr INTEGER;
