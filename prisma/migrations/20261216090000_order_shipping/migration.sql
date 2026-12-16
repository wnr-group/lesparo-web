-- India Post delivery charge on a retail order. Defaults to 0, so existing orders and the running site are unaffected.
ALTER TABLE "retail_orders" ADD COLUMN "shipping" DOUBLE PRECISION NOT NULL DEFAULT 0;
