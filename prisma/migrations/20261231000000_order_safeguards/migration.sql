-- Additive only: the code deployed before this keeps working.
ALTER TABLE "retail_orders" ADD COLUMN "cancelled_at" TIMESTAMP(3), ADD COLUMN "cancel_reason" TEXT;

CREATE INDEX "stock_movements_order_id_idx" ON "stock_movements"("order_id");
-- An order's units can be returned once only, per product and size.
CREATE UNIQUE INDEX "stock_movements_one_return_per_order" ON "stock_movements"("order_id", "product_id", "size") WHERE "reason" = 'order_cancelled';

ALTER TABLE "retail_orders"
  ADD CONSTRAINT "retail_orders_status_known" CHECK ("status" IN ('new', 'confirmed', 'shipped', 'delivered', 'cancelled')),
  ADD CONSTRAINT "retail_orders_payment_status_known" CHECK ("payment_status" IN ('pending', 'verifying', 'paid', 'failed', 'refund_due', 'partially_refunded', 'refunded')),
  ADD CONSTRAINT "retail_orders_amounts_nonneg" CHECK ("subtotal" >= 0 AND "shipping" >= 0);
ALTER TABLE "retail_order_items" ADD CONSTRAINT "retail_order_items_quantity_positive" CHECK ("quantity" > 0);
ALTER TABLE "payments" ADD CONSTRAINT "payments_amount_positive" CHECK ("amount" > 0);
ALTER TABLE "refunds" ADD CONSTRAINT "refunds_amount_positive" CHECK ("amount" > 0);

-- Every other table already refuses the public API roles.
ALTER TABLE "_prisma_migrations" ENABLE ROW LEVEL SECURITY;
