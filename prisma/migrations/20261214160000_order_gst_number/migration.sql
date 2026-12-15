-- GSTIN a retail buyer chose to give at checkout. Optional, so the running site is unaffected.
ALTER TABLE "retail_orders" ADD COLUMN "gst_number" TEXT;
