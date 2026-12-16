-- How each order's delivery charge was worked out. Nullable or defaulted, so existing orders are unaffected.
ALTER TABLE "retail_orders" ADD COLUMN "shipping_tax" DOUBLE PRECISION NOT NULL DEFAULT 0, ADD COLUMN "shipping_weight_g" INTEGER, ADD COLUMN "shipping_zone" TEXT, ADD COLUMN "shipping_slab" TEXT;
