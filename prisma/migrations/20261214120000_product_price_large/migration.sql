-- Price for sizes 3XL, 4XL and 5XL. Optional, so the running site is unaffected.
ALTER TABLE "products" ADD COLUMN "price_large" DOUBLE PRECISION;
