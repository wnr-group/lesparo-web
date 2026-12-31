-- Temporary holds, kept apart from the actual stock: available = product_stock.quantity minus the holds that count.
-- Deploy this together with the code: older code takes units off stock when an order is placed.
BEGIN;

CREATE TABLE "stock_reservations" (
    "id" TEXT NOT NULL,
    "order_id" TEXT NOT NULL,
    "product_id" TEXT NOT NULL,
    "size" TEXT NOT NULL DEFAULT '',
    "quantity" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'active',
    "expires_at" TIMESTAMP(3) NOT NULL,
    "locked_at" TIMESTAMP(3),
    "resolved_at" TIMESTAMP(3),
    "release_reason" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "stock_reservations_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "stock_reservations_quantity_positive" CHECK ("quantity" > 0),
    CONSTRAINT "stock_reservations_status_known" CHECK ("status" IN ('active', 'sold', 'released'))
);
CREATE INDEX "stock_reservations_product_id_size_status_idx" ON "stock_reservations"("product_id", "size", "status");
CREATE INDEX "stock_reservations_order_id_idx" ON "stock_reservations"("order_id");
-- One live hold (or sale) per order, product and size. Released rows stay as history.
CREATE UNIQUE INDEX "stock_reservations_one_live" ON "stock_reservations"("order_id", "product_id", "size") WHERE "status" IN ('active', 'sold');
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_order_id_fkey" FOREIGN KEY ("order_id") REFERENCES "retail_orders"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_reservations" ADD CONSTRAINT "stock_reservations_product_id_fkey" FOREIGN KEY ("product_id") REFERENCES "products"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "stock_reservations" ENABLE ROW LEVEL SECURITY;

ALTER TABLE "retail_orders" ADD COLUMN "gateway_checked_at" TIMESTAMP(3), ADD COLUMN "capture_claimed_at" TIMESTAMP(3);

-- Existing unpaid online orders had their units taken off stock. Give them back and hold them instead.
-- Only "new" orders: one that staff confirmed or shipped keeps its units taken.
CREATE TEMPORARY TABLE "_to_hold" ON COMMIT DROP AS
  SELECT m."id" AS movement_id, m."order_id", m."product_id", m."size", -m."delta" AS quantity,
         COALESCE(o."payment_due_at", CURRENT_TIMESTAMP) AS expires_at,
         CASE WHEN o."razorpay_order_id" IS NOT NULL THEN CURRENT_TIMESTAMP END AS locked_at
  FROM "stock_movements" m JOIN "retail_orders" o ON o."id" = m."order_id"
  WHERE m."reason" = 'order' AND m."delta" < 0
    AND o."payment_method" = 'razorpay' AND o."status" = 'new' AND o."payment_status" IN ('pending', 'failed', 'verifying')
    AND NOT EXISTS (SELECT 1 FROM "stock_movements" r WHERE r."order_id" = m."order_id" AND r."reason" = 'order_cancelled');

UPDATE "product_stock" s SET "quantity" = s."quantity" + t.total
  FROM (SELECT "product_id", "size", SUM(quantity)::int AS total FROM "_to_hold" GROUP BY 1, 2) t
  WHERE s."product_id" = t."product_id" AND s."size" = t."size";

INSERT INTO "stock_reservations" ("id", "order_id", "product_id", "size", "quantity", "expires_at", "locked_at")
  SELECT gen_random_uuid()::text, h."order_id", h."product_id", h."size", h.quantity, h.expires_at, h.locked_at
  FROM "_to_hold" h JOIN "product_stock" s ON s."product_id" = h."product_id" AND s."size" = h."size";

-- The history keeps both sides: the old movement is relabelled, so it is not later read as a sale.
UPDATE "stock_movements" SET "reason" = 'hold_converted' WHERE "id" IN (SELECT movement_id FROM "_to_hold");
INSERT INTO "stock_movements" ("id", "product_id", "size", "delta", "quantity_after", "reason", "note", "actor", "order_id")
  SELECT gen_random_uuid()::text, h."product_id", h."size", h.quantity, s."quantity", 'reservation_backfill', 'Unpaid order: units held instead of taken', 'system', h."order_id"
  FROM "_to_hold" h JOIN "product_stock" s ON s."product_id" = h."product_id" AND s."size" = h."size";

-- An order's units are sold once.
CREATE UNIQUE INDEX "stock_movements_one_sale_per_order" ON "stock_movements"("order_id", "product_id", "size") WHERE "reason" = 'order';

COMMIT;
